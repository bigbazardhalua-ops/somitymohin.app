/* Friends Somity Modular Bundle */
"use strict";

/* === MODULE: core/config.js === */
(function(global) {
  'use strict';
  var BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  var FS = global.FS = global.FS || {};

  FS.APP_VERSION = '1.7.0';
  FS.SUPER_ADMIN_PHONE = '01820906716';
  FS.DEFAULT_API_URL = 'https://script.google.com/macros/s/AKfycbyPQbwYKMK0yrT7BDOvPCxZahBVBpcEfNxvUvi0oQvdIJ62PERDcZUMJ9usUGwaiT_fyg/exec';
  FS.STORAGE_PREFIX = 'fs_v1';

  FS.toBn = function(val) {
    return String(val === null || val === undefined ? '' : val).replace(/[0-9]/g, function(d) {
      return BN_DIGITS[Number(d)];
    });
  };

  FS.taka = function(num) {
    var n = Math.round(Number(num) || 0);
    return '৳ ' + FS.toBn(n.toLocaleString('en-IN'));
  };

  FS.normalizePhone = function(p) {
    var d = String(p || '').replace(/[^0-9]/g, '');
    if (d.length === 13 && d.indexOf('880') === 0) d = '0' + d.slice(3);
    if (d.length === 10 && d.indexOf('1') === 0) d = '0' + d;
    return d;
  };

  FS.normalizePeriod = function(val) {
    if (val === null || val === undefined || val === '') return '';
    var s = String(val).trim().replace(/^'/, '');
    var m = s.match(/^(\d{4})-(\d{1,2})/);
    if (m) return m[1] + '-' + String(Number(m[2])).padStart(2, '0');
    var d = new Date(s);
    if (!isNaN(d.getTime())) {
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    }
    return s;
  };

  FS.padMemberNo = function(val) {
    var s = String(val === null || val === undefined ? '' : val).trim().replace(/^'/, '');
    if (!s) return '001';
    return /^\d+$/.test(s) ? s.padStart(3, '0') : s;
  };

  FS.curPeriod = function() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  };

  FS.formatDateBn = function(ts) {
    if (!ts) return '-';
    var d = new Date(Number(ts));
    if (isNaN(d.getTime())) return '-';
    return FS.toBn(d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear());
  };

  FS.compareVersions = function(a, b) {
    var pa = String(a || '0').replace(/^v/i, '').split('.').map(function(x) { return parseInt(x, 10) || 0; });
    var pb = String(b || '0').replace(/^v/i, '').split('.').map(function(x) { return parseInt(x, 10) || 0; });
    for (var i = 0; i < Math.max(pa.length, pb.length); i++) {
      var va = pa[i] || 0, vb = pb[i] || 0;
      if (va > vb) return 1;
      if (va < vb) return -1;
    }
    return 0;
  };

  FS.uuid = function(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  };

  FS.esc = function(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  FS.getApiUrl = function() {
    var stored = localStorage.getItem('fs_v1::global::api_url');
    if (stored === '__LOCAL__') return '';
    if (stored && stored.trim()) return stored.trim();
    return FS.DEFAULT_API_URL || '';
  };

  FS.setApiUrl = function(url) {
    var clean = String(url || '').trim();
    if (clean === '__LOCAL__' || clean === '') {
      localStorage.setItem('fs_v1::global::api_url', '__LOCAL__');
      if (global.FriendsBridge && typeof global.FriendsBridge.saveApiConfig === 'function') {
        global.FriendsBridge.saveApiConfig('');
      }
      return;
    }
    localStorage.setItem('fs_v1::global::api_url', clean);
    if (global.FriendsBridge && typeof global.FriendsBridge.saveApiConfig === 'function') {
      global.FriendsBridge.saveApiConfig(clean);
    }
  };

  FS.getTheme = function() {
    return localStorage.getItem('fs_v1::global::theme') || 'neoglass-light';
  };

  FS.setTheme = function(mode) {
    localStorage.setItem('fs_v1::global::theme', mode);
    document.body.classList.toggle('theme-dark-glass', mode === 'dark-glass');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', mode === 'dark-glass' ? '#0B1220' : '#EAEFF5');
    if (global.FriendsBridge && typeof global.FriendsBridge.setStatusBarDark === 'function') {
      global.FriendsBridge.setStatusBarDark(mode === 'dark-glass');
    }
  };

  FS.getUiMode = function() {
    return localStorage.getItem('fs_v1::global::ui_mode') || 'simple';
  };

  FS.setUiMode = function(mode) {
    localStorage.setItem('fs_v1::global::ui_mode', mode === 'pro' ? 'pro' : 'simple');
  };

  FS.getDefaultRolePerms = function(role) {
    var r = String(role || 'member');
    if (r === 'owner' || r === 'admin') {
      return { can_collect: true, can_approve_members: true, can_manage_loans: true, can_post_notice: true, can_manage_policy: true, can_view_audit: true, can_export_reports: true, can_manage_settings: true, can_void_ledger: true };
    }
    if (r === 'cashier') {
      return { can_collect: true, can_approve_members: false, can_manage_loans: true, can_post_notice: false, can_manage_policy: false, can_view_audit: true, can_export_reports: true, can_manage_settings: false, can_void_ledger: false };
    }
    if (r === 'officer') {
      return { can_collect: true, can_approve_members: false, can_manage_loans: false, can_post_notice: false, can_manage_policy: false, can_view_audit: false, can_export_reports: false, can_manage_settings: false, can_void_ledger: false };
    }
    if (r === 'auditor') {
      return { can_collect: false, can_approve_members: false, can_manage_loans: false, can_post_notice: false, can_manage_policy: false, can_view_audit: true, can_export_reports: true, can_manage_settings: false, can_void_ledger: false };
    }
    return { can_collect: false, can_approve_members: false, can_manage_loans: false, can_post_notice: false, can_manage_policy: false, can_view_audit: false, can_export_reports: false, can_manage_settings: false, can_void_ledger: false };
  };

  FS.hasPerm = function(state, key) {
    if (!state) return false;
    if (state.role === 'owner') return true;
    var p = state.my_perms || FS.getDefaultRolePerms(state.role);
    return !!p[key];
  };

  FS.PERM_LABELS = {
    can_collect: 'কিস্তি ও জমা আদায় এন্ট্রি',
    can_approve_members: 'সদস্য যোগ ও আবেদন অ্যাপ্রুভ',
    can_manage_loans: 'ঋণ বিতরণ ও EMI পরিচালনা',
    can_post_notice: 'অফিশিয়াল নোটিশ, পিন ও পোল',
    can_manage_policy: 'নীতিমালা আপডেট',
    can_view_audit: 'অডিট লগ ও কমিটি রুম দেখা',
    can_export_reports: 'Excel / PDF রিপোর্ট ও ব্যাকআপ',
    can_manage_settings: 'সমিতি ব্র্যান্ডিং ও সেটিংস',
    can_void_ledger: 'ভুল লেনদেন বাতিল (Undo) ও লভ্যাংশ'
  };

  FS.WALLET_LABELS = { cash: 'নগদ (Cash)', bkash: 'বিকাশ (bKash)', nagad: 'নগদ অ্যাপ (Nagad)', bank: 'ব্যাংক (Bank)' };
  FS.ROLE_LABELS = {
    owner: 'সমিতি অ্যাডমিন (Owner)',
    admin: 'কো-অ্যাডমিন (Admin)',
    cashier: 'কোষাধ্যক্ষ (Cashier)',
    officer: 'মাঠকর্মী (Officer)',
    auditor: 'কমিটি অডিটর (Read-Only)',
    member: 'সাধারণ সদস্য (Member)'
  };
  FS.SOMITY_TYPE_LABELS = {
    monthly_savings: 'মাসিক সঞ্চয় সমিতি',
    weekly_loan: 'সাপ্তাহিক কিস্তি ও ঋণ',
    tan_somity: 'টান সমিতি (লটারি/ড্র)'
  };
  FS.TX_TYPE_LABELS = {
    installment: 'কিস্তি আদায়',
    deposit: 'সাধারণ সঞ্চয়',
    onetime_capital: 'এককালীন মূলধন',
    fine: 'বিলম্ব জরিমানা',
    withdraw: 'সঞ্চয় উত্তোলন',
    loan_disburse: 'ঋণ বিতরণ',
    loan_repay: 'ঋণের কিস্তি',
    office_income: 'অফিস আয়',
    office_expense: 'অফিস ব্যয়',
    dividend: 'শেয়ার লভ্যাংশ',
    loan_taken: 'সমিতির ঋণ গ্রহণ (দেনা)',
    loan_taken_repay: 'দেনা পরিশোধ',
    transfer_in: 'অ্যাকাউন্টে স্থানান্তর (+)',
    transfer_out: 'অ্যাকাউন্ট থেকে স্থানান্তর (-)',
    asset_invest: 'বিনিয়োগ / জমি মূলধন',
    asset_return: 'বিনিয়োগ মূলধন ফেরত',
    invest_profit: 'বিনিয়োগ / সম্পদ লাভ',
    invest_loss: 'বিনিয়োগ / সম্পদ ক্ষতি'
  };
  FS.INCOME_SECTORS = ['ব্যাংক সুদ', 'ভাড়া আয়', 'সেবা / ফি আয়', 'ব্যবসায়িক আয়', 'ভর্তি ফি / অনুদান', 'অন্যান্য আয়'];
  FS.getChatSound = function() {
    return localStorage.getItem('fs_v1::global::chat_sound') !== 'off';
  };
  FS.setChatSound = function(enabled) {
    localStorage.setItem('fs_v1::global::chat_sound', enabled ? 'on' : 'off');
  };
  FS.playChime = function() {
    if (!FS.getChatSound()) return;
    try {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.11);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.23);
    } catch (e) {}
  };
  var BN_NUM_WORDS = [
    '', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়', 'দশ',
    'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোল', 'সতেরো', 'আঠারো', 'উনিশ', 'বিশ',
    'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'ঊনত্রিশ', 'ত্রিশ',
    'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'ঊনচল্লিশ', 'চল্লিশ',
    'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'ঊনপঞ্চাশ', 'পঞ্চাশ',
    'একান্ন', 'বায়ান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'ঊনষাট', 'ষাট',
    'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'ঊনসত্তর', 'সত্তর',
    'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আটাত্তর', 'ঊনআশি', 'আশি',
    'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাশি', 'আটাশি', 'ঊননব্বই', 'নব্বই',
    'একানব্বই', 'বিরানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই'
  ];

  FS.toBanglaWords = function(amount) {
    var n = Math.floor(Math.abs(Number(amount) || 0));
    if (n === 0) return 'শূন্য টাকা মাত্র';
    var parts = [];
    var crore = Math.floor(n / 10000000);
    if (crore > 0) { parts.push(FS.toBn(crore) + ' কোটি'); n %= 10000000; }
    var lakh = Math.floor(n / 100000);
    if (lakh > 0) { parts.push((BN_NUM_WORDS[lakh] || FS.toBn(lakh)) + ' লক্ষ'); n %= 100000; }
    var thousand = Math.floor(n / 1000);
    if (thousand > 0) { parts.push((BN_NUM_WORDS[thousand] || FS.toBn(thousand)) + ' হাজার'); n %= 1000; }
    var hundred = Math.floor(n / 100);
    if (hundred > 0) { parts.push((BN_NUM_WORDS[hundred] || FS.toBn(hundred)) + ' শত'); n %= 100; }
    if (n > 0) { parts.push(BN_NUM_WORDS[n] || FS.toBn(n)); }
    return parts.join(' ') + ' টাকা মাত্র';
  };
  // Transparent 1-to-1 DM Cipher (Protects private DM text inside Google Sheets as enc_v1:...)
  FS.DmCrypto = (function() {
    var PREFIX = 'enc_v1:';
    function utf8ToBytes(str) {
      var s = unescape(encodeURIComponent(String(str || '')));
      var out = new Uint8Array(s.length);
      for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
      return out;
    }
    function bytesToUtf8(bytes) {
      var bin = '';
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return decodeURIComponent(escape(bin));
    }
    function deriveStreamByte(seedArr, idx) {
      var h = 2166136261 ^ (idx * 16777619);
      for (var i = 0; i < seedArr.length; i++) {
        h ^= seedArr[i];
        h = Math.imul(h, 16777619);
      }
      return (h >>> 16) & 255;
    }
    function makeSeed(somityId, dmChannel) {
      return utf8ToBytes('FS_DM_E2E_V1::' + String(somityId || '') + '::' + String(dmChannel || ''));
    }
    return {
      isEncrypted: function(text) {
        return typeof text === 'string' && text.indexOf(PREFIX) === 0;
      },
      encrypt: function(somityId, dmChannel, plainText) {
        if (!plainText) return '';
        if (String(plainText).indexOf(PREFIX) === 0) return String(plainText);
        try {
          var pt = utf8ToBytes(plainText);
          var seed = makeSeed(somityId, dmChannel);
          var ct = new Uint8Array(pt.length);
          for (var i = 0; i < pt.length; i++) {
            ct[i] = pt[i] ^ deriveStreamByte(seed, i);
          }
          var bin = '';
          for (var j = 0; j < ct.length; j++) bin += String.fromCharCode(ct[j]);
          return PREFIX + btoa(bin);
        } catch (e) {
          return String(plainText);
        }
      },
      decrypt: function(somityId, dmChannel, text) {
        if (!text || String(text).indexOf(PREFIX) !== 0) return String(text || '');
        try {
          var b64 = String(text).slice(PREFIX.length);
          var bin = atob(b64);
          var seed = makeSeed(somityId, dmChannel);
          var pt = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) {
            pt[i] = bin.charCodeAt(i) ^ deriveStreamByte(seed, i);
          }
          return bytesToUtf8(pt);
        } catch (e) {
          return '🔒 [ডিক্রিপ্ট ব্যর্থ]';
        }
      }
    };
  })();
})(window);


/* === MODULE: core/tenant-store.js === */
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


/* === MODULE: core/api-client.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  function defaultLocalAppConfig() {
    return {
      feature_flags: {
        allow_somity_create: true,
        require_somity_approval: false,
        enable_chat: true,
        enable_tan_somity: true,
        enable_dps_fdr: true,
        enable_officer_mode: true,
        enable_investments: true,
        maintenance_mode: false
      },
      broadcast_notice: '',
      apk_update: { latest_version: FS.APP_VERSION, min_version: '1.0.0', update_mode: 'optional', download_url: '', changelog: '' }
    };
  }

  function getLocalDB() {
    var db = FS.Store.getGlobal('local_cloud_db', {
      users: [],
      somities: {},
      join_requests: [],
      pin_resets: [],
      handovers: [],
      app_config: defaultLocalAppConfig()
    });
    if (!db.app_config) db.app_config = defaultLocalAppConfig();
    if (!Array.isArray(db.handovers)) db.handovers = [];
    return db;
  }

  function isLocalAppAdmin(u) {
    return !!(u && FS.normalizePhone(u.phone) === FS.SUPER_ADMIN_PHONE);
  }

  function resolveLocalPerms(mem) {
    var base = FS.getDefaultRolePerms(mem ? mem.role : 'member');
    if (!mem || mem.role === 'owner' || mem.role === 'auditor') return base;
    try {
      var custom = JSON.parse(mem.perms_json || '{}');
      Object.keys(base).forEach(function(k) {
        if (typeof custom[k] === 'boolean') base[k] = custom[k];
      });
    } catch (e) {}
    return base;
  }

  function saveLocalDB(db) {
    FS.Store.setGlobal('local_cloud_db', db);
  }

  function listLocalSomities(db, uid) {
    var out = [];
    Object.keys(db.somities).forEach(function(sid) {
      var s = db.somities[sid];
      var m = (s.members || []).find(function(x) { return x.user_id === uid && x.status === 'active'; });
      if (m) {
        out.push({
          somity_id: sid,
          name: s.settings.name,
          invite_code: s.settings.invite_code,
          icon_url: s.settings.icon_data_url || '',
          role: m.role,
          status: s.status || 'active',
          joined_at: m.joined_at
        });
      }
    });
    return out;
  }

  function pushLocalAudit(sObj, user, action, targetId, detail) {
    sObj.audit = sObj.audit || [];
    sObj.audit.push({
      audit_id: FS.uuid('AUD'),
      actor_id: user.user_id,
      actor_name: user.name,
      action: action,
      target_id: String(targetId || ''),
      detail_json: JSON.stringify(detail || {}),
      created_at: Date.now()
    });
  }

  function localDispatch(action, body) {
    var db = getLocalDB();
    var now = Date.now();
    var phone = FS.normalizePhone(body.phone);

    if (action === 'health') {
      return { ok: true, mode: 'local', configured: true, version: FS.APP_VERSION, ts: now };
    }

    if (action === 'register') {
      if (!phone || phone.length < 10) return { ok: false, error: 'সঠিক মোবাইল নম্বর দিন (১১ ডিজিট)' };
      if (!body.name || String(body.name).trim().length < 2) return { ok: false, error: 'আপনার পূর্ণ নাম দিন' };
      if (!body.pin || String(body.pin).trim().length < 4) return { ok: false, error: 'কমপক্ষে ৪ ডিজিটের PIN দিন' };
      if (db.users.some(function(u) { return u.phone === phone; })) {
        return { ok: false, error: 'এই নম্বরে ইতিমধ্যেই অ্যাকাউন্ট আছে, লগইন করুন' };
      }
      var u = {
        user_id: FS.uuid('U').toUpperCase(),
        phone: phone,
        name: String(body.name).trim(),
        pin_hash: String(body.pin_hash || body.pin),
        recovery: String(body.recovery_answer || '').trim().toLowerCase(),
        created_at: now
      };
      db.users.push(u);
      var linked = 0;
      Object.keys(db.somities).forEach(function(sid) {
        (db.somities[sid].members || []).forEach(function(m) {
          if (m.phone === phone && !m.user_id) {
            m.user_id = u.user_id;
            m.updated_at = now;
            linked++;
          }
        });
      });
      saveLocalDB(db);
      return {
        ok: true,
        user: { user_id: u.user_id, phone: u.phone, name: u.name },
        is_app_admin: isLocalAppAdmin(u),
        app_config: db.app_config,
        session_token: FS.uuid('TOK'),
        linked_somities: linked,
        somities: listLocalSomities(db, u.user_id)
      };
    }

    if (action === 'login') {
      var found = db.users.find(function(x) { return x.phone === phone; });
      if (!found) return { ok: false, error: 'এই নম্বরে কোনো অ্যাকাউন্ট পাওয়া যায়নি' };
      if (found.pin_hash !== String(body.pin_hash || body.pin || '')) {
        return { ok: false, error: 'ভুল PIN/পাসওয়ার্ড' };
      }
      Object.keys(db.somities).forEach(function(sid) {
        (db.somities[sid].members || []).forEach(function(m) {
          if (m.phone === phone && !m.user_id) { m.user_id = found.user_id; m.updated_at = now; }
        });
      });
      saveLocalDB(db);
      return {
        ok: true,
        user: { user_id: found.user_id, phone: found.phone, name: found.name },
        is_app_admin: isLocalAppAdmin(found),
        app_config: db.app_config,
        session_token: FS.uuid('TOK'),
        somities: listLocalSomities(db, found.user_id)
      };
    }

    if (action === 'reset_pin_confirm') {
      var u2 = db.users.find(function(x) { return x.phone === phone; });
      if (!u2) return { ok: false, error: 'অ্যাকাউন্ট পাওয়া যায়নি' };
      var ansOk = body.recovery_answer && u2.recovery && String(body.recovery_answer).trim().toLowerCase() === u2.recovery;
      var codeObj = db.pin_resets.find(function(r) { return r.phone === phone && r.code === String(body.reset_code || '') && !r.used && r.expires_at > now; });
      if (!ansOk && !codeObj) return { ok: false, error: 'রিকভারি উত্তর বা এডমিন রিসেট কোড মেলেনি' };
      if (codeObj) codeObj.used = true;
      u2.pin_hash = String(body.new_pin_hash || body.new_pin || '');
      saveLocalDB(db);
      return { ok: true, message: 'PIN সফলভাবে রিসেট হয়েছে। এখন লগইন করুন।' };
    }

    var uid = String(body.user_id || '');
    var curUser = db.users.find(function(x) { return x.user_id === uid; });
    if (!curUser) return { ok: false, error: 'সেশন পাওয়া যায়নি, আবার লগইন করুন', code: 'UNAUTH' };

    if (action === 'me') {
      return {
        ok: true,
        user: { user_id: curUser.user_id, phone: curUser.phone, name: curUser.name },
        is_app_admin: isLocalAppAdmin(curUser),
        app_config: db.app_config,
        somities: listLocalSomities(db, uid)
      };
    }
    if (action === 'logout') return { ok: true };

    if (action === 'change_pin') {
      if (curUser.pin_hash !== String(body.old_pin_hash || body.old_pin || '')) {
        return { ok: false, error: 'বর্তমান PIN সঠিক নয়' };
      }
      curUser.pin_hash = String(body.new_pin_hash || body.new_pin || '');
      saveLocalDB(db);
      return { ok: true, message: 'PIN সফলভাবে পরিবর্তন হয়েছে' };
    }

    if (action === 'admin_overview') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন (Super Admin) এটি দেখতে পারবেন', code: 'FORBIDDEN' };
      var sList = Object.keys(db.somities).map(function(k) {
        var so = db.somities[k];
        var ow = (so.members || []).find(function(m) { return m.role === 'owner'; });
        return {
          somity_id: k,
          name: so.settings.name,
          invite_code: so.settings.invite_code,
          owner_label: ow ? (ow.name + ' (' + ow.phone + ')') : '-',
          member_count: (so.members || []).filter(function(m) { return m.status === 'active'; }).length,
          status: so.status || 'active',
          created_at: (so.audit && so.audit[0]) ? so.audit[0].created_at : now
        };
      });
      return {
        ok: true,
        version: FS.APP_VERSION,
        stats: {
          total_users: db.users.length,
          total_somities: sList.length,
          active_somities: sList.filter(function(x) { return x.status === 'active'; }).length,
          pending_somities: sList.filter(function(x) { return x.status === 'pending'; }).length,
          suspended_somities: sList.filter(function(x) { return x.status === 'suspended'; }).length,
          pending_handovers: db.handovers.filter(function(h) { return h.status === 'pending'; }).length
        },
        app_config: db.app_config,
        somities: sList,
        handover_requests: db.handovers.slice().reverse()
      };
    }

    if (action === 'admin_update_config') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি পরিবর্তন করতে পারবেন', code: 'FORBIDDEN' };
      var patchCfg = body.app_config || {};
      if (patchCfg.feature_flags) db.app_config.feature_flags = Object.assign(db.app_config.feature_flags, patchCfg.feature_flags);
      if (patchCfg.broadcast_notice !== undefined) db.app_config.broadcast_notice = String(patchCfg.broadcast_notice || '').slice(0, 500);
      if (patchCfg.apk_update) db.app_config.apk_update = Object.assign(db.app_config.apk_update, patchCfg.apk_update);
      saveLocalDB(db);
      return { ok: true, app_config: db.app_config, message: 'গ্লোবাল অ্যাপ কনফিগারেশন সেভ হয়েছে ✓' };
    }

    if (action === 'admin_set_somity_status') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি পরিবর্তন করতে পারবেন', code: 'FORBIDDEN' };
      var ts = db.somities[body.somity_id];
      if (!ts) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
      ts.status = body.status || 'active';
      saveLocalDB(db);
      return { ok: true, somity_id: body.somity_id, status: ts.status, message: 'সমিতির স্ট্যাটাস আপডেট হয়েছে (' + ts.status + ')' };
    }

    if (action === 'admin_sheet_fixer') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি চালাতে পারবেন', code: 'FORBIDDEN' };
      var fixCnt = 0;
      Object.keys(db.somities).forEach(function(k) {
        var so = db.somities[k];
        (so.members || []).forEach(function(m) {
          m.member_no = FS.padMemberNo(m.member_no);
          m.phone = FS.normalizePhone(m.phone);
          if (m.perms_json === undefined) m.perms_json = '{}';
        });
        (so.ledger || []).forEach(function(t) {
          t.period = FS.normalizePeriod(t.period);
        });
        fixCnt++;
      });
      saveLocalDB(db);
      return { ok: true, fixed_somities: fixCnt, fixed_ledger_periods: 0, fixed_member_nos: 0, message: 'লোকাল ডাটা ফরম্যাট ফিক্স সম্পন্ন (' + fixCnt + 'টি সমিতি)' };
    }

    if (action === 'admin_global_backup') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি চালাতে পারবেন', code: 'FORBIDDEN' };
      return { ok: true, file_name: 'local_master_backup_' + FS.curPeriod() + '.json', message: 'মাস্টার ব্যাকআপ স্ন্যাপশট প্রস্তুত ✓' };
    }

    if (action === 'admin_handover_review') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন (Super Admin) এটি অনুমোদন করতে পারবেন', code: 'FORBIDDEN' };
      var req = db.handovers.find(function(h) { return h.req_id === body.req_id; });
      if (!req) return { ok: false, error: 'আবেদন পাওয়া যায়নি' };
      var dec = String(body.decision || 'approve');
      req.updated_at = now;
      req.reviewed_by = curUser.name;
      if (dec === 'reject') {
        req.status = 'rejected';
        req.copy_url = '';
        req.xlsx_url = '';
        req.admin_note = String(body.admin_note || 'অ্যাডমিন বাতিল করেছেন');
        saveLocalDB(db);
        return { ok: true, status: 'rejected', message: 'হ্যান্ডওভার আবেদন বাতিল করা হয়েছে।' };
      }
      if (dec === 'revoke') {
        req.status = 'revoked';
        req.copy_url = '';
        req.xlsx_url = '';
        req.admin_note = String(body.admin_note || 'লিংক বাতিল করা হয়েছে');
        saveLocalDB(db);
        return { ok: true, status: 'revoked', message: 'ডাউনলোড লিংক বাতিল (Revoke) করা হয়েছে।' };
      }
      req.status = 'approved';
      req.copy_url = 'local://standalone-sheet-copy/' + req.somity_id;
      req.xlsx_url = 'local://standalone-sheet-xlsx/' + req.somity_id;
      req.admin_note = String(body.admin_note || 'অনুমোদিত');
      saveLocalDB(db);
      return { ok: true, status: 'approved', copy_url: req.copy_url, xlsx_url: req.xlsx_url, message: 'স্ট্যান্ডঅ্যালোন শিট অনুমোদিত ও প্রস্তুত হয়েছে ✓' };
    }

    if (action === 'sheet_rebuild') {
      var srSom = db.somities[body.somity_id];
      if (!srSom) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
      var srMem = (srSom.members || []).find(function(m) { return m.user_id === uid && m.status === 'active'; });
      if (!isLocalAppAdmin(curUser) && (!srMem || srMem.role !== 'owner')) {
        return { ok: false, error: 'শুধু সমিতি অ্যাডমিন (Owner) বা Super Admin শিট রি-বিল্ড করতে পারবেন' };
      }
      var actCnt = (srSom.members || []).filter(function(m) { return m.status === 'active'; }).length;
      return { ok: true, mode: actCnt <= 100 ? 'full_per_member' : 'lite_summary', member_sheets: Math.min(actCnt, 100), message: '৫টি সারসংক্ষেপ ও ' + Math.min(actCnt, 100) + 'টি ব্যক্তিগত সদস্য শিট প্রস্তুত হয়েছে ✓' };
    }

    if (action === 'sheet_handover_request') {
      var hrSom = db.somities[body.somity_id];
      if (!hrSom) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
      var hrMem = (hrSom.members || []).find(function(m) { return m.user_id === uid && m.status === 'active'; });
      var isSa = isLocalAppAdmin(curUser);
      if (!isSa && (!hrMem || hrMem.role !== 'owner')) {
        return { ok: false, error: 'শুধু সমিতি অ্যাডমিন (Owner) শিট হ্যান্ডওভারের আবেদন করতে পারবেন' };
      }
      if (db.handovers.some(function(h) { return h.somity_id === body.somity_id && h.status === 'pending'; })) {
        return { ok: false, error: 'এই সমিতির একটি শিট হ্যান্ডওভার আবেদন ইতিমধ্যেই অ্যাডমিন অনুমোদনের অপেক্ষায় (Pending) আছে।' };
      }
      var newReq = {
        req_id: FS.uuid('HO'),
        somity_id: body.somity_id,
        somity_name: hrSom.settings.name,
        requester_id: uid,
        requester_name: curUser.name,
        requester_phone: curUser.phone,
        include_kyc: !!body.include_kyc,
        note: String(body.note || '').slice(0, 240),
        status: isSa ? 'approved' : 'pending',
        copy_url: isSa ? ('local://standalone-sheet-copy/' + body.somity_id) : '',
        xlsx_url: isSa ? ('local://standalone-sheet-xlsx/' + body.somity_id) : '',
        admin_note: isSa ? 'Super Admin সরাসরি অনুমোদিত' : '',
        reviewed_by: isSa ? curUser.name : '',
        created_at: now,
        updated_at: now
      };
      db.handovers.push(newReq);
      saveLocalDB(db);
      return {
        ok: true,
        req_id: newReq.req_id,
        status: newReq.status,
        copy_url: newReq.copy_url,
        xlsx_url: newReq.xlsx_url,
        message: isSa ? 'স্ট্যান্ডঅ্যালোন শিট প্রস্তুত হয়েছে ✓' : 'আবেদন পাঠানো হয়েছে। অ্যাপ অ্যাডমিন অনুমোদন দিলেই ডাউনলোড বাটন চালু হবে।'
      };
    }

    if (action === 'sheet_handover_status') {
      var hsSom = db.somities[body.somity_id];
      if (!hsSom) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
      var hsMem = (hsSom.members || []).find(function(m) { return m.user_id === uid && m.status === 'active'; });
      if (!isLocalAppAdmin(curUser) && (!hsMem || ['owner', 'admin'].indexOf(hsMem.role) === -1)) {
        return { ok: false, error: 'অনুমতি নেই' };
      }
      var latestHo = null;
      for (var hi = db.handovers.length - 1; hi >= 0; hi--) {
        if (db.handovers[hi].somity_id === body.somity_id) {
          var h = db.handovers[hi];
          latestHo = Object.assign({}, h, {
            copy_url: h.status === 'approved' ? h.copy_url : '',
            xlsx_url: h.status === 'approved' ? h.xlsx_url : ''
          });
          break;
        }
      }
      return { ok: true, handover: latestHo };
    }

    if (action === 'somity_create') {
      if (!isLocalAppAdmin(curUser) && db.app_config.feature_flags && db.app_config.feature_flags.allow_somity_create === false) return { ok: false, error: 'নতুন সমিতি তৈরি সাময়িকভাবে বন্ধ রাখা হয়েছে।' };
      var name = String(body.name || '').trim();
      if (name.length < 2) return { ok: false, error: 'সমিতির নাম কমপক্ষে ২ অক্ষরের দিন' };
      var sid = 'SM_' + Math.random().toString(36).slice(2, 8).toUpperCase();
      var code = 'FS-' + Math.floor(1000 + Math.random() * 9000);
      var settings = {
        somity_id: sid,
        name: name,
        invite_code: code,
        somity_type: body.somity_type || 'monthly_savings',
        start_month: FS.normalizePeriod(body.start_month || FS.curPeriod()),
        initial_deposit_per_share: Math.max(0, Number(body.initial_deposit_per_share || 0)),
        installment_amount: Math.max(10, Number(body.installment_amount || 500)),
        due_day: Math.max(1, Math.min(28, Number(body.due_day || 10))),
        late_fine: Math.max(0, Number(body.late_fine || 50)),
        max_loan_multiplier: Math.max(1, Number(body.max_loan_multiplier || 3)),
        icon_data_url: body.icon_data_url || '',
        seal_data_url: '',
        signature_data_url: '',
        modules: Object.assign({ tan_somity: false, dps_fdr: false, officer_mode: false, office_finance: true }, body.modules || {})
      };
      var clauses = Array.isArray(body.clauses_bn) && body.clauses_bn.length ? body.clauses_bn : [
        '১. প্রতি মাসের নির্ধারিত তারিখের মধ্যে নিয়মিত কিস্তি পরিশোধ করতে হবে।',
        '২. নির্ধারিত তারিখের পর কিস্তি দিলে নীতিমালা অনুযায়ী বিলম্ব জরিমানা প্রযোজ্য হবে।',
        '৩. সমিতির সকল সিদ্ধান্ত সংখ্যাগরিষ্ঠ সদস্যের ভোটে গৃহীত হবে।'
      ];
      var initSt = (!isLocalAppAdmin(curUser) && db.app_config.feature_flags && db.app_config.feature_flags.require_somity_approval) ? 'pending' : 'active';
      db.somities[sid] = {
        status: initSt,
        settings: settings,
        policies: [{ version: 1, rules_json: JSON.stringify({ installment: settings.installment_amount, due_day: settings.due_day, fine: settings.late_fine, max_loan_multiplier: settings.max_loan_multiplier }), clauses_bn: JSON.stringify(clauses), updated_by: curUser.name, updated_at: now }],
        policy_acks: [{ ack_id: FS.uuid('ACK'), member_id: 'M_001', user_id: uid, policy_version: 1, acked_at: now }],
        accounts_summary: [{ account_type: 'cash', balance: 0 }, { account_type: 'bkash', balance: 0 }, { account_type: 'nagad', balance: 0 }, { account_type: 'bank', balance: 0 }],
        members: [{ member_id: 'M_001', user_id: uid, phone: curUser.phone, name: curUser.name, member_no: '001', shares: 1, role: 'owner', status: 'active', area: 'মূল শাখা', nominee_json: '{}', photo_url: '', joined_at: now, updated_at: now }],
        payment_channels: [], payment_requests: [], bank_requests: [],
        bank_accounts: [], bank_txns: [], assets: [], governance: [],
        ledger: [], loans: [], schemes: [],
        chat: [{ msg_id: FS.uuid('MSG'), client_uuid: 'init_' + sid, channel: 'announcements', sender_id: uid, sender_name: curUser.name, text: 'স্বাগতম! "' + name + '" সফলভাবে চালু হয়েছে। ইনভাইট কোড: ' + code, reply_to: '', poll_json: '', is_pinned: 'yes', created_at: now, updated_at: now }],
        audit: [{ audit_id: FS.uuid('AUD'), actor_id: uid, actor_name: curUser.name, action: 'SOMITY_CREATE', target_id: sid, detail_json: JSON.stringify({ invite_code: code }), created_at: now }]
      };
      saveLocalDB(db);
      return { ok: true, somity: settings, somities: listLocalSomities(db, uid) };
    }

    if (action === 'somity_join_code') {
      var cUp = String(body.invite_code || '').trim().toUpperCase();
      var targetSid = Object.keys(db.somities).find(function(k) { return db.somities[k].settings.invite_code === cUp; });
      if (!targetSid) return { ok: false, error: 'ভুল ইনভাইট কোড! কোডটি যাচাই করুন' };
      var already = (db.somities[targetSid].members || []).some(function(m) { return m.user_id === uid && m.status === 'active'; });
      if (already) return { ok: false, error: 'আপনি ইতিমধ্যেই এই সমিতির সক্রিয় সদস্য' };
      var dup = db.join_requests.some(function(r) { return r.somity_id === targetSid && r.user_id === uid && r.status === 'pending'; });
      if (dup) return { ok: false, error: 'আপনার আবেদন ইতিমধ্যেই পেন্ডিং আছে' };
      db.join_requests.push({ req_id: FS.uuid('REQ'), somity_id: targetSid, user_id: uid, phone: curUser.phone, name: curUser.name, note: String(body.note || '').trim(), status: 'pending', created_at: now });
      saveLocalDB(db);
      return { ok: true, somity_name: db.somities[targetSid].settings.name, message: 'আবেদন পাঠানো হয়েছে। এডমিন অ্যাপ্রুভ করলে যুক্ত হবেন।' };
    }

    // Tenant-scoped actions
    var targetSomityId = body.somity_id;
    if (action === 'join_review' && !targetSomityId) {
      var jrLookup = db.join_requests.find(function(r) { return r.req_id === body.req_id; });
      if (jrLookup) targetSomityId = jrLookup.somity_id;
    }
    var sObj = db.somities[targetSomityId];
    if (!sObj) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
    if (sObj.status === 'suspended') return { ok: false, error: 'এই সমিতিটি সাময়িকভাবে স্থগিত করা হয়েছে।' };
    var myMem = (sObj.members || []).find(function(m) { return m.user_id === uid && m.status === 'active'; });
    if (!myMem) return { ok: false, error: 'আপনি এই সমিতির সক্রিয় সদস্য নন' };
    var isOwner = myMem.role === 'owner';
    var isAdmin = isOwner || myMem.role === 'admin';

    if (action === 'somity_update_settings') {
      if (!isAdmin) return { ok: false, error: 'সেটিংস বদলানোর অনুমতি শুধু Owner/Admin-এর' };
      var patch = body.settings || {};
      ['name', 'somity_type', 'start_month', 'initial_deposit_per_share', 'installment_amount', 'due_day', 'late_fine', 'max_loan_multiplier', 'auto_decimal_shares', 'share_unit_value', 'opening_cash', 'fine_policy', 'committee', 'locked_years', 'icon_data_url', 'seal_data_url', 'signature_data_url', 'modules'].forEach(function(k) {
        if (patch[k] !== undefined) sObj.settings[k] = patch[k];
      });
      pushLocalAudit(sObj, curUser, 'SETTINGS_UPDATE', targetSomityId, { keys: Object.keys(patch) });
      saveLocalDB(db);
      return { ok: true, settings: sObj.settings, somities: listLocalSomities(db, uid) };
    }

    if (action === 'join_review') {
      if (!isAdmin) return { ok: false, error: 'আবেদন রিভিউ করার অনুমতি নেই' };
      var jr = db.join_requests.find(function(r) { return r.req_id === body.req_id && r.somity_id === targetSomityId; });
      if (!jr) return { ok: false, error: 'আবেদন পাওয়া যায়নি' };
      jr.status = body.decision === 'approve' ? 'approved' : 'rejected';
      if (body.decision === 'approve') {
        var existingShadow = (sObj.members || []).find(function(m) { return m.phone === jr.phone; });
        var memId;
        if (existingShadow) {
          existingShadow.user_id = jr.user_id;
          existingShadow.status = 'active';
          existingShadow.updated_at = now;
          memId = existingShadow.member_id;
        } else {
          var nextNo = String(sObj.members.length + 1).padStart(3, '0');
          memId = 'M_' + nextNo;
          sObj.members.push({
            member_id: memId, user_id: jr.user_id, phone: jr.phone, name: jr.name,
            member_no: nextNo, shares: 1, role: 'member', status: 'active',
            area: 'সাধারণ', nominee_json: '{}', photo_url: '', joined_at: now, updated_at: now
          });
        }
        pushLocalAudit(sObj, curUser, 'MEMBER_APPROVE', memId, { name: jr.name, phone: jr.phone });
      }
      saveLocalDB(db);
      return { ok: true };
    }

    if (action === 'member_add_shadow') {
      if (!isAdmin) return { ok: false, error: 'সদস্য যোগ করার অনুমতি শুধু Owner/Admin-এর' };
      var mPhone = FS.normalizePhone(body.phone);
      var mName = String(body.name || '').trim();
      if (!mName || mPhone.length < 10) return { ok: false, error: 'সদস্যের নাম ও সঠিক মোবাইল নম্বর দিন' };
      if ((sObj.members || []).some(function(m) { return m.phone === mPhone; })) {
        return { ok: false, error: 'এই মোবাইল নম্বরের সদস্য ইতিমধ্যেই যুক্ত আছেন' };
      }
      var matchU = db.users.find(function(x) { return x.phone === mPhone; });
      var no2 = String(sObj.members.length + 1).padStart(3, '0');
      var mRole = ['member', 'auditor', 'officer', 'cashier', 'admin'].indexOf(body.role) !== -1 ? body.role : 'member';
      if (mRole === 'admin' && !isOwner) mRole = 'member';
      var mem = {
        member_id: 'M_' + no2,
        user_id: matchU ? matchU.user_id : '',
        phone: mPhone,
        name: mName,
        member_no: no2,
        shares: Math.max(1, Number(body.shares || 1)),
        role: mRole,
        status: 'active',
        area: String(body.area || 'সাধারণ').trim(),
        nominee_json: JSON.stringify(body.nominee || {}),
        photo_url: String(body.photo_url || ''),
        perms_json: JSON.stringify(body.perms || {}),
        kyc_json: JSON.stringify(body.kyc || {}),
        config_json: JSON.stringify(body.config || {}),
        joined_at: now,
        updated_at: now
      };
      sObj.members.push(mem);
      if (body.config && Number(body.config.initial_onetime || 0) > 0) {
        sObj.ledger.push({
          tx_id: FS.uuid('TX_INIT'), client_uuid: 'INIT_' + mem.member_id + '_' + now,
          member_id: mem.member_id, type: 'onetime_capital', amount: Number(body.config.initial_onetime),
          account_type: 'cash', period: FS.curPeriod(), is_advance: 'no',
          note: 'প্রাথমিক এককালীন মূলধন জমা', collected_by: curUser.name, is_voided: 'no',
          created_by: uid, created_at: now, updated_at: now
        });
      }
      pushLocalAudit(sObj, curUser, 'MEMBER_ADD_SHADOW', mem.member_id, { name: mName, phone: mPhone, auto_linked: !!matchU });
      saveLocalDB(db);
      return { ok: true, member_id: mem.member_id, auto_linked: !!matchU };
    }

    if (action === 'member_update') {
      if (!isAdmin) return { ok: false, error: 'সদস্য আপডেট করার অনুমতি নেই' };
      var tm = (sObj.members || []).find(function(m) { return m.member_id === body.member_id; });
      if (!tm) return { ok: false, error: 'সদস্য পাওয়া যায়নি' };
      if (tm.role === 'owner' && body.status && body.status !== 'active') {
        return { ok: false, error: 'প্রতিষ্ঠাতা (Owner)-কে বাদ দেওয়া যাবে না। আগে Owner হস্তান্তর করুন।' };
      }
      if (body.name) tm.name = String(body.name).trim();
      if (body.shares !== undefined) tm.shares = Math.max(1, Number(body.shares));
      if (body.area !== undefined) tm.area = String(body.area).trim();
      if (body.nominee !== undefined) tm.nominee_json = JSON.stringify(body.nominee);
      if (body.photo_url !== undefined) tm.photo_url = String(body.photo_url);
      if (body.role && isOwner && tm.role !== 'owner' && ['member', 'auditor', 'officer', 'cashier', 'admin'].indexOf(body.role) !== -1) {
        tm.role = body.role;
      }
      if (body.perms !== undefined && isOwner && tm.role !== 'owner') {
        tm.perms_json = JSON.stringify(body.perms || {});
      }
      if (body.status && ['active', 'suspended', 'left'].indexOf(body.status) !== -1 && tm.role !== 'owner') {
        tm.status = body.status;
      }
      tm.updated_at = now;
      pushLocalAudit(sObj, curUser, 'MEMBER_UPDATE', tm.member_id, { role: tm.role, status: tm.status, shares: tm.shares });
      saveLocalDB(db);
      return { ok: true };
    }

    if (action === 'member_transfer_owner') {
      if (!isOwner) return { ok: false, error: 'শুধু বর্তমান প্রতিষ্ঠাতা (Owner) দায়িত্ব হস্তান্তর করতে পারবেন' };
      var nextOwner = (sObj.members || []).find(function(m) { return m.member_id === body.target_member_id; });
      if (!nextOwner || nextOwner.status !== 'active' || !nextOwner.user_id) {
        return { ok: false, error: 'নতুন প্রতিষ্ঠাতা হিসেবে শুধু অ্যাপে যুক্ত সক্রিয় সদস্যকে নির্বাচন করা যাবে' };
      }
      nextOwner.role = 'owner';
      nextOwner.updated_at = now;
      myMem.role = 'admin';
      myMem.updated_at = now;
      pushLocalAudit(sObj, curUser, 'OWNER_TRANSFER', nextOwner.member_id, { new_owner: nextOwner.name });
      saveLocalDB(db);
      return { ok: true, message: 'প্রতিষ্ঠাতার দায়িত্ব "' + nextOwner.name + '"-এর কাছে হস্তান্তর হয়েছে' };
    }

    if (action === 'issue_pin_reset') {
      if (!isAdmin) return { ok: false, error: 'রিসেট কোড তৈরির অনুমতি নেই' };
      var tPh = FS.normalizePhone(body.target_phone);
      var code6 = String(Math.floor(100000 + Math.random() * 900000));
      db.pin_resets.push({ phone: tPh, somity_id: targetSomityId, code: code6, expires_at: now + 3600000, used: false });
      saveLocalDB(db);
      return { ok: true, reset_code: code6, expires_in_min: 60 };
    }

    if (action === 'policy_update') {
      if (!isAdmin) return { ok: false, error: 'নীতিমালা পরিবর্তনের অনুমতি নেই' };
      var nextVer = (sObj.policies.length || 0) + 1;
      var rules = body.rules || {
        installment: sObj.settings.installment_amount,
        due_day: sObj.settings.due_day,
        fine: sObj.settings.late_fine,
        max_loan_multiplier: sObj.settings.max_loan_multiplier
      };
      if (rules.installment) sObj.settings.installment_amount = Number(rules.installment);
      if (rules.due_day) sObj.settings.due_day = Number(rules.due_day);
      if (rules.fine !== undefined) sObj.settings.late_fine = Number(rules.fine);
      if (rules.max_loan_multiplier) sObj.settings.max_loan_multiplier = Number(rules.max_loan_multiplier);

      sObj.policies.push({
        version: nextVer,
        rules_json: JSON.stringify(rules),
        clauses_bn: JSON.stringify(body.clauses_bn || []),
        updated_by: curUser.name,
        updated_at: now
      });
      sObj.chat.push({
        msg_id: FS.uuid('MSG'), client_uuid: 'pol_' + nextVer + '_' + now,
        channel: 'announcements', sender_id: uid, sender_name: curUser.name,
        text: 'নীতিমালা ভার্সন ' + FS.toBn(nextVer) + ' প্রকাশিত হয়েছে। অনুগ্রহ করে পড়ে "আমি একমত" বাটনে ট্যাপ করুন।',
        reply_to: '', poll_json: '', is_pinned: 'yes', created_at: now, updated_at: now
      });
      pushLocalAudit(sObj, curUser, 'POLICY_UPDATE', 'v' + nextVer, rules);
      saveLocalDB(db);
      return { ok: true, version: nextVer };
    }

    if (action === 'policy_ack') {
      var ver = Number(body.version || 1);
      var existsAck = (sObj.policy_acks || []).some(function(a) { return a.user_id === uid && Number(a.policy_version) === ver; });
      if (!existsAck) {
        sObj.policy_acks.push({ ack_id: FS.uuid('ACK'), member_id: myMem.member_id, user_id: uid, policy_version: ver, acked_at: now });
        saveLocalDB(db);
      }
      return { ok: true, already_acked: existsAck };
    }

    if (action === 'pay_channel_save') {
      if (['owner', 'admin', 'cashier'].indexOf(myMem.role) === -1) return { ok: false, error: 'পেমেন্ট চ্যানেল সেভ করার অনুমতি নেই' };
      sObj.payment_channels = sObj.payment_channels || [];
      var chId = String(body.channel_id || FS.uuid('CH'));
      var chObj = {
        channel_id: chId,
        category: String(body.category || 'MOBILE').toUpperCase() === 'BANK' ? 'BANK' : 'MOBILE',
        title: String(body.title || '').trim(),
        account_no: String(body.account_no || '').trim(),
        account_type: String(body.account_type || 'Personal (Send Money)').trim(),
        holder_name: String(body.holder_name || '').trim(),
        branch: String(body.branch || '').trim(),
        routing_no: String(body.routing_no || '').trim(),
        status: String(body.status || 'active') === 'disabled' ? 'disabled' : 'active',
        updated_at: now
      };
      if (!chObj.title || !chObj.account_no) return { ok: false, error: 'চ্যানেলের নাম ও অ্যাকাউন্ট নম্বর দিন' };
      var idxCh = sObj.payment_channels.findIndex(function(x) { return x.channel_id === chId; });
      if (idxCh !== -1) sObj.payment_channels[idxCh] = chObj;
      else sObj.payment_channels.push(chObj);
      saveLocalDB(db);
      return { ok: true, channel_id: chId, message: 'পেমেন্ট চ্যানেল সেভ হয়েছে ✓' };
    }

    if (action === 'pay_channel_delete') {
      if (!isAdmin) return { ok: false, error: 'অনুমতি নেই' };
      sObj.payment_channels = (sObj.payment_channels || []).filter(function(x) { return x.channel_id !== body.channel_id; });
      saveLocalDB(db);
      return { ok: true, message: 'পেমেন্ট চ্যানেল মুছে ফেলা হয়েছে' };
    }

    if (action === 'pay_req_submit') {
      var prAmt = Number(body.amount || 0);
      if (prAmt <= 0) return { ok: false, error: 'সঠিক টাকার পরিমাণ দিন' };
      sObj.payment_requests = sObj.payment_requests || [];
      var pr = {
        req_id: FS.uuid('PR'),
        member_id: myMem.member_id,
        user_id: uid,
        member_name: myMem.name,
        member_no: FS.padMemberNo(myMem.member_no),
        amount: prAmt,
        method: ['cash', 'bkash', 'nagad', 'bank'].indexOf(body.method) !== -1 ? body.method : 'bkash',
        channel_id: String(body.channel_id || ''),
        trx_id: String(body.trx_id || '').trim().slice(0, 80),
        period: FS.normalizePeriod(body.period || FS.curPeriod()),
        tx_type: String(body.tx_type || 'installment'),
        screenshot_url: String(body.screenshot_url || '').slice(0, 44000),
        note: String(body.note || '').trim().slice(0, 220),
        status: 'pending',
        admin_note: '',
        reviewed_by: '',
        tx_id: '',
        created_at: now,
        updated_at: now
      };
      sObj.payment_requests.push(pr);
      saveLocalDB(db);
      return { ok: true, req_id: pr.req_id, status: 'pending', message: 'পেমেন্ট রিকোয়েস্ট পাঠানো হয়েছে। অ্যাডমিন অ্যাপ্রুভ করলেই আপনার হিসাবে যুক্ত হবে ✓' };
    }

    if (action === 'pay_req_review') {
      if (!resolveLocalPerms(myMem).can_collect) return { ok: false, error: 'পেমেন্ট অনুমোদনের অনুমতি নেই' };
      var prItem = (sObj.payment_requests || []).find(function(x) { return x.req_id === body.req_id; });
      if (!prItem) return { ok: false, error: 'রিকোয়েস্ট পাওয়া যায়নি' };
      if (prItem.status !== 'pending') return { ok: false, error: 'ইতিমধ্যেই প্রসেস হয়েছে' };
      prItem.reviewed_by = curUser.name;
      prItem.updated_at = now;
      if (body.decision === 'reject') {
        prItem.status = 'rejected';
        prItem.admin_note = String(body.admin_note || 'যাচাইয়ে মেলেনি');
        saveLocalDB(db);
        return { ok: true, status: 'rejected', message: 'পেমেন্ট রিকোয়েস্ট বাতিল করা হয়েছে' };
      }
      var prUuid = 'PAYREQ_' + prItem.req_id;
      var newTxId = FS.uuid('TX');
      if (!sObj.ledger.some(function(x) { return x.client_uuid === prUuid; })) {
        sObj.ledger.push({
          tx_id: newTxId, client_uuid: prUuid, member_id: prItem.member_id,
          type: prItem.tx_type || 'installment', amount: Number(prItem.amount),
          account_type: prItem.method || 'bkash', period: FS.normalizePeriod(prItem.period || FS.curPeriod()),
          is_advance: 'no',
          note: 'সেল্ফ পে' + (prItem.trx_id ? (' TrxID: ' + prItem.trx_id) : '') + (prItem.note ? (' • ' + prItem.note) : ''),
          collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now
        });
      }
      prItem.status = 'approved';
      prItem.admin_note = String(body.admin_note || 'অনুমোদিত');
      prItem.tx_id = newTxId;
      pushLocalAudit(sObj, curUser, 'PAY_REQ_APPROVE', prItem.req_id, { member: prItem.member_name, amount: prItem.amount });
      saveLocalDB(db);
      return { ok: true, status: 'approved', tx_id: newTxId, message: 'পেমেন্ট অনুমোদিত ও লেজারে যুক্ত হয়েছে ✓' };
    }

    if (action === 'bank_req_submit') {
      var bName = String(body.bank_name || '').trim();
      if (bName.length < 2) return { ok: false, error: 'ব্যাংকের নাম লিখুন' };
      sObj.bank_requests = sObj.bank_requests || [];
      var br = {
        breq_id: FS.uuid('BR'), member_id: myMem.member_id, member_name: myMem.name,
        bank_name: bName, note: String(body.note || '').slice(0, 200),
        status: 'pending', admin_note: '', created_at: now, updated_at: now
      };
      sObj.bank_requests.push(br);
      saveLocalDB(db);
      return { ok: true, breq_id: br.breq_id, message: 'সেম-ব্যাংক রিকোয়েস্ট পাঠানো হয়েছে ✓' };
    }

    if (action === 'bank_req_review') {
      if (['owner', 'admin', 'cashier'].indexOf(myMem.role) === -1) return { ok: false, error: 'অনুমতি নেই' };
      var brItem = (sObj.bank_requests || []).find(function(x) { return x.breq_id === body.breq_id; });
      if (!brItem) return { ok: false, error: 'ব্যাংক রিকোয়েস্ট পাওয়া যায়নি' };
      brItem.status = body.status === 'rejected' ? 'rejected' : 'fulfilled';
      brItem.admin_note = String(body.admin_note || '');
      brItem.updated_at = now;
      saveLocalDB(db);
      return { ok: true, status: brItem.status, message: 'ব্যাংক রিকোয়েস্ট আপডেট হয়েছে ✓' };
    }

    if (action === 'member_rate_update') {
      if (!isAdmin) return { ok: false, error: 'অনুমতি নেই' };
      var rm = (sObj.members || []).find(function(m) { return m.member_id === body.member_id; });
      if (!rm) return { ok: false, error: 'সদস্য পাওয়া যায়নি' };
      var cfg = {};
      try { cfg = JSON.parse(rm.config_json || '{}'); } catch (e) {}
      if (!Array.isArray(cfg.rate_history)) cfg.rate_history = [];
      if (body.legacy_deposit !== undefined) cfg.legacy_deposit = Math.max(0, Number(body.legacy_deposit || 0));
      if (body.initial_onetime !== undefined) cfg.initial_onetime = Math.max(0, Number(body.initial_onetime || 0));
      if (body.start_month) cfg.start_month = FS.normalizePeriod(body.start_month);
      if (body.monthly_rate !== undefined && Number(body.monthly_rate) > 0) cfg.monthly_rate = Number(body.monthly_rate);
      if (body.add_rate_change && body.add_rate_change.from && Number(body.add_rate_change.rate) > 0) {
        var eff = FS.normalizePeriod(body.add_rate_change.from);
        cfg.rate_history = cfg.rate_history.filter(function(x) { return FS.normalizePeriod(x.from) !== eff; });
        cfg.rate_history.push({ id: FS.uuid('RC'), from: eff, rate: Number(body.add_rate_change.rate), shares: Math.max(1, Number(body.add_rate_change.shares || rm.shares || 1)), updated_at: now });
        cfg.rate_history.sort(function(a, b) { return String(a.from).localeCompare(String(b.from)); });
        cfg.monthly_rate = Number(body.add_rate_change.rate);
      }
      rm.config_json = JSON.stringify(cfg);
      rm.updated_at = now;
      pushLocalAudit(sObj, curUser, 'MEMBER_RATE_UPDATE', rm.member_id, cfg);
      saveLocalDB(db);
      return { ok: true, config: cfg, message: 'সদস্যের চাঁদার হার ও সাবেক জমা আপডেট হয়েছে ✓' };
    }

    if (action === 'member_kyc_save') {
      var km = (sObj.members || []).find(function(m) { return m.member_id === body.member_id; });
      if (!km) return { ok: false, error: 'সদস্য পাওয়া যায়নি' };
      if (!isAdmin && km.user_id !== uid) return { ok: false, error: 'অন্য সদস্যের KYC পরিবর্তনের অনুমতি নেই' };
      var k = body.kyc || {};
      var cleanK = {
        nid: String(k.nid || '').trim(),
        father_name: String(k.father_name || '').trim(),
        dob: String(k.dob || '').trim(),
        profession: String(k.profession || '').trim(),
        address: String(k.address || '').trim(),
        nominee_name: String(k.nominee_name || '').trim(),
        nominee_relation: String(k.nominee_relation || '').trim(),
        nominee_nid: String(k.nominee_nid || '').trim(),
        nominee_phone: FS.normalizePhone(k.nominee_phone || ''),
        nominee_percent: Math.max(0, Math.min(100, Number(k.nominee_percent === undefined ? 100 : k.nominee_percent))),
        verified: isAdmin ? !!k.verified : false,
        updated_at: now
      };
      km.nominee_json = JSON.stringify({ name: cleanK.nominee_name, relation: cleanK.nominee_relation, phone: cleanK.nominee_phone });
      km.kyc_json = JSON.stringify(cleanK);
      km.updated_at = now;
      saveLocalDB(db);
      return { ok: true, kyc: cleanK, message: 'সদস্যের KYC ও নমিনি তথ্য সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'bank_account_save') {
      if (['owner', 'admin', 'cashier'].indexOf(myMem.role) === -1) return { ok: false, error: 'অনুমতি নেই' };
      var bn = String(body.bank_name || '').trim();
      if (bn.length < 2) return { ok: false, error: 'ব্যাংকের নাম দিন' };
      sObj.bank_accounts = sObj.bank_accounts || [];
      var bId = String(body.bank_id || FS.uuid('BNK'));
      var bObj = {
        bank_id: bId, bank_name: bn, branch: String(body.branch || '').trim(),
        acct_last4: String(body.acct_last4 || '').trim(),
        opening_balance: Math.max(0, Number(body.opening_balance || 0)),
        status: body.status === 'closed' ? 'closed' : 'active', created_at: now, updated_at: now
      };
      var bi = sObj.bank_accounts.findIndex(function(x) { return x.bank_id === bId; });
      if (bi !== -1) sObj.bank_accounts[bi] = bObj; else sObj.bank_accounts.push(bObj);
      saveLocalDB(db);
      return { ok: true, bank_id: bId, message: 'ব্যাংক অ্যাকাউন্ট সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'bank_txn_add') {
      if (['owner', 'admin', 'cashier'].indexOf(myMem.role) === -1) return { ok: false, error: 'অনুমতি নেই' };
      var bAmt = Number(body.amount || 0);
      if (bAmt <= 0 || !body.bank_id) return { ok: false, error: 'ব্যাংক ও সঠিক টাকার পরিমাণ দিন' };
      var btType = String(body.tx_type || 'cash_to_bank');
      if (btType === 'bank_transfer' && (!body.to_bank_id || body.to_bank_id === body.bank_id)) return { ok: false, error: 'ভিন্ন গন্তব্য ব্যাংক বেছে নিন' };
      sObj.bank_txns = sObj.bank_txns || [];
      var btxId = FS.uuid('BTX');
      var txD = String(body.tx_date || new Date().toISOString().slice(0, 10));
      var perB = FS.normalizePeriod(txD.slice(0, 7));
      sObj.bank_txns.push({
        btx_id: btxId, bank_id: body.bank_id, to_bank_id: String(body.to_bank_id || ''),
        tx_type: btType, amount: bAmt, tx_date: txD, note: String(body.note || ''),
        ref_id: '', created_by: curUser.name, created_at: now
      });
      if (btType === 'cash_to_bank') {
        sObj.ledger.push({ tx_id: FS.uuid('TXB1'), client_uuid: 'B1_' + btxId, member_id: '', type: 'transfer_out', amount: bAmt, account_type: 'cash', period: perB, is_advance: 'no', note: 'ব্যাংকে জমা', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
        sObj.ledger.push({ tx_id: FS.uuid('TXB2'), client_uuid: 'B2_' + btxId, member_id: '', type: 'transfer_in', amount: bAmt, account_type: 'bank', period: perB, is_advance: 'no', note: 'ব্যাংকে জমা', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
      } else if (btType === 'bank_to_cash') {
        sObj.ledger.push({ tx_id: FS.uuid('TXB1'), client_uuid: 'B1_' + btxId, member_id: '', type: 'transfer_out', amount: bAmt, account_type: 'bank', period: perB, is_advance: 'no', note: 'ব্যাংক থেকে উত্তোলন', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
        sObj.ledger.push({ tx_id: FS.uuid('TXB2'), client_uuid: 'B2_' + btxId, member_id: '', type: 'transfer_in', amount: bAmt, account_type: 'cash', period: perB, is_advance: 'no', note: 'ব্যাংক থেকে উত্তোলন', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
      }
      saveLocalDB(db);
      return { ok: true, btx_id: btxId, message: 'ব্যাংক লেনদেন সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'asset_save') {
      if (['owner', 'admin', 'cashier'].indexOf(myMem.role) === -1) return { ok: false, error: 'অনুমতি নেই' };
      var aKind = String(body.kind || 'investment');
      var aTitle = String(body.title || '').trim();
      var aPrin = Number(body.principal || 0);
      if (!aTitle || aPrin <= 0) return { ok: false, error: 'নাম ও সঠিক মূলধন দিন' };
      sObj.assets = sObj.assets || [];
      sObj.bank_txns = sObj.bank_txns || [];
      var aId = FS.uuid('AST');
      var aDate = String(body.purchase_date || new Date().toISOString().slice(0, 10));
      var aPer = FS.normalizePeriod(aDate.slice(0, 7));
      var aMeta = Object.assign({ payments: [], sales: [] }, body.meta || {});
      var aPaid = aKind === 'land' ? Number(body.paid_amount || 0) : aPrin;
      var aActProf = Number(body.actual_profit || 0);
      sObj.assets.push({
        asset_id: aId, kind: aKind, sector: String(body.sector || aKind), title: aTitle,
        purchase_date: aDate, principal: aPrin, paid_amount: aPaid,
        expected_rate: Number(body.expected_rate || 0), actual_profit: aActProf,
        market_value: Number(body.market_value || aPrin), bank_id: String(body.bank_id || ''),
        maturity_date: String(body.maturity_date || ''), meta_json: JSON.stringify(aMeta),
        status: 'active', created_at: now, updated_at: now
      });
      if (aKind === 'bank_fdr') {
        if (body.bank_id) sObj.bank_txns.push({ btx_id: FS.uuid('BTX'), bank_id: body.bank_id, to_bank_id: '', tx_type: 'fdr_debit', amount: aPrin, tx_date: aDate, note: 'ব্যাংক FDR: ' + aTitle, ref_id: aId, created_by: curUser.name, created_at: now });
        sObj.ledger.push({ tx_id: FS.uuid('TXF'), client_uuid: 'FDR_' + aId, member_id: '', type: 'asset_invest', amount: aPrin, account_type: 'bank', period: aPer, is_advance: 'no', note: 'ব্যাংক FDR: ' + aTitle, collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
      } else if (aKind === 'investment') {
        var sAcc = body.source_account || 'cash';
        if (sAcc === 'bank' && body.bank_id) sObj.bank_txns.push({ btx_id: FS.uuid('BTX'), bank_id: body.bank_id, to_bank_id: '', tx_type: 'fdr_debit', amount: aPrin, tx_date: aDate, note: 'বিনিয়োগ: ' + aTitle, ref_id: aId, created_by: curUser.name, created_at: now });
        sObj.ledger.push({ tx_id: FS.uuid('TXI'), client_uuid: 'INV_' + aId, member_id: '', type: 'asset_invest', amount: aPrin, account_type: sAcc, period: aPer, is_advance: 'no', note: 'বিনিয়োগ: ' + aTitle, collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
        if (aActProf > 0) sObj.ledger.push({ tx_id: FS.uuid('TXP'), client_uuid: 'IPF_' + aId, member_id: '', type: 'invest_profit', amount: aActProf, account_type: sAcc, period: aPer, is_advance: 'no', note: 'বিনিয়োগ লাভ: ' + aTitle, collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
        else if (aActProf < 0) sObj.ledger.push({ tx_id: FS.uuid('TXL'), client_uuid: 'ILS_' + aId, member_id: '', type: 'invest_loss', amount: Math.abs(aActProf), account_type: sAcc, period: aPer, is_advance: 'no', note: 'বিনিয়োগ ক্ষতি: ' + aTitle, collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
      }
      saveLocalDB(db);
      return { ok: true, asset_id: aId, message: 'সম্পদ/বিনিয়োগ সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'land_payment_add') {
      if (['owner', 'admin', 'cashier'].indexOf(myMem.role) === -1) return { ok: false, error: 'অনুমতি নেই' };
      var lAst = (sObj.assets || []).find(function(x) { return x.asset_id === body.asset_id && x.kind === 'land'; });
      if (!lAst) return { ok: false, error: 'জমি পাওয়া যায়নি' };
      var ownA = Math.max(0, Number(body.own_amount || 0));
      var borA = Math.max(0, Number(body.borrow_amount || 0));
      if (ownA + borA <= 0) return { ok: false, error: 'টাকার অঙ্ক দিন' };
      var lMeta = {}; try { lMeta = JSON.parse(lAst.meta_json || '{}'); } catch (e) {}
      if (!Array.isArray(lMeta.payments)) lMeta.payments = [];
      var lpId = FS.uuid('LP');
      var lpD = String(body.pay_date || new Date().toISOString().slice(0, 10));
      lMeta.payments.push({ pay_id: lpId, pay_type: body.pay_type || 'বায়না', date: lpD, total: ownA + borA, own_amount: ownA, borrow_amount: borA, creditor: body.creditor || '', source: body.source_account || 'cash', note: body.note || '' });
      lAst.paid_amount = Number(lAst.paid_amount || 0) + ownA + borA;
      lAst.meta_json = JSON.stringify(lMeta);
      lAst.updated_at = now;
      if (ownA > 0) {
        var lSrc = body.source_account || 'cash';
        if (lSrc === 'bank' && body.bank_id) { sObj.bank_txns = sObj.bank_txns || []; sObj.bank_txns.push({ btx_id: FS.uuid('BTX'), bank_id: body.bank_id, to_bank_id: '', tx_type: 'land_debit', amount: ownA, tx_date: lpD, note: 'জমি ' + (body.pay_type || 'বায়না') + ': ' + lAst.title, ref_id: lpId, created_by: curUser.name, created_at: now }); }
        sObj.ledger.push({ tx_id: FS.uuid('TXLP'), client_uuid: 'LND_' + lpId, member_id: '', type: 'asset_invest', amount: ownA, account_type: lSrc, period: FS.normalizePeriod(lpD.slice(0, 7)), is_advance: 'no', note: 'জমি ' + (body.pay_type || 'বায়না') + ' (' + lAst.title + ')', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
      }
      if (borA > 0) {
        sObj.loans.push({
          loan_id: FS.uuid('LNLND'), client_uuid: 'LNLND_' + lpId, member_id: '', principal: borA,
          profit_rate: 0, emi_count: 1, paid_amount: 0, status: 'active', due_day: 10, disbursed_at: now, updated_at: now,
          meta_json: JSON.stringify({ direction: 'taken', party_type: 'external', party_name: body.creditor || ('জমি ধার: ' + lAst.title), source_account: 'land_direct', guarantors: [], principal_paid: 0, interest_paid: 0, emi_marks: [], note: 'স্প্লিট ফান্ডিং ধার' })
        });
      }
      saveLocalDB(db);
      return { ok: true, pay_id: lpId, paid_amount: lAst.paid_amount, message: 'জমির পেমেন্ট সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'asset_sell') {
      if (['owner', 'admin', 'cashier'].indexOf(myMem.role) === -1) return { ok: false, error: 'অনুমতি নেই' };
      var sAst = (sObj.assets || []).find(function(x) { return x.asset_id === body.asset_id; });
      if (!sAst) return { ok: false, error: 'সম্পদ পাওয়া যায়নি' };
      var sp = Math.min(Number(sAst.paid_amount || sAst.principal || 0), Number(body.sold_principal || 0));
      var prc = Number(body.proceeds || 0);
      if (sp <= 0 || prc < 0) return { ok: false, error: 'সঠিক অঙ্ক দিন' };
      var pl = prc - sp;
      var sMeta = {}; try { sMeta = JSON.parse(sAst.meta_json || '{}'); } catch (e) {}
      if (!Array.isArray(sMeta.sales)) sMeta.sales = [];
      var slId = FS.uuid('SL');
      var slD = String(body.sale_date || new Date().toISOString().slice(0, 10));
      var fDest = (sAst.kind === 'bank_fdr' && (body.bank_id || sAst.bank_id)) ? 'bank' : (body.dest_account || 'cash');
      var fBnk = body.bank_id || sAst.bank_id || '';
      sMeta.sales.push({ sale_id: slId, date: slD, sold_principal: sp, proceeds: prc, profit_loss: pl, dest: fDest, bank_id: fBnk, note: body.note || '' });
      sAst.principal = Math.max(0, Number(sAst.principal || 0) - sp);
      sAst.paid_amount = Math.max(0, Number(sAst.paid_amount || 0) - sp);
      sAst.actual_profit = Number(sAst.actual_profit || 0) + pl;
      if (sAst.paid_amount <= 0) sAst.status = 'sold';
      sAst.meta_json = JSON.stringify(sMeta);
      sAst.updated_at = now;
      if (fDest === 'bank' && fBnk) { sObj.bank_txns = sObj.bank_txns || []; sObj.bank_txns.push({ btx_id: FS.uuid('BTX'), bank_id: fBnk, to_bank_id: '', tx_type: 'sale_credit', amount: prc, tx_date: slD, note: 'বিক্রয়/ভাঙানো: ' + sAst.title, ref_id: slId, created_by: curUser.name, created_at: now }); }
      var slPer = FS.normalizePeriod(slD.slice(0, 7));
      sObj.ledger.push({ tx_id: FS.uuid('TXR'), client_uuid: 'RET_' + slId, member_id: '', type: 'asset_return', amount: sp, account_type: fDest, period: slPer, is_advance: 'no', note: 'মূলধন ফেরত (' + sAst.title + ')', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
      if (pl > 0) sObj.ledger.push({ tx_id: FS.uuid('TXP'), client_uuid: 'SPF_' + slId, member_id: '', type: 'invest_profit', amount: pl, account_type: fDest, period: slPer, is_advance: 'no', note: 'সম্পদ বিক্রয় লাভ (' + sAst.title + ')', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
      else if (pl < 0) sObj.ledger.push({ tx_id: FS.uuid('TXL'), client_uuid: 'SLS_' + slId, member_id: '', type: 'invest_loss', amount: Math.abs(pl), account_type: fDest, period: slPer, is_advance: 'no', note: 'সম্পদ বিক্রয় ক্ষতি (' + sAst.title + ')', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
      saveLocalDB(db);
      return { ok: true, sale_id: slId, profit_loss: pl, message: 'সম্পদ বিক্রয়/ভাঙানো সম্পন্ন ✓' };
    }

    if (action === 'loan_advanced_create') {
      if (!resolveLocalPerms(myMem).can_manage_loans) return { ok: false, error: 'ঋণ পরিচালনার অনুমতি নেই' };
      var lPrin = Number(body.principal || 0);
      if (lPrin <= 0) return { ok: false, error: 'সঠিক অঙ্ক দিন' };
      var lDir = body.direction === 'taken' ? 'taken' : 'given';
      var lAcc = body.account_type || 'cash';
      var lnId = FS.uuid('LN');
      var lm = {
        direction: lDir, party_type: body.party_type || 'member', party_name: body.party_name || '',
        source_account: lAcc, guarantors: Array.isArray(body.guarantors) ? body.guarantors : [],
        principal_paid: 0, interest_paid: 0, due_date: body.due_date || '', emi_marks: [], note: body.note || ''
      };
      sObj.loans.push({
        loan_id: lnId, client_uuid: 'ADV_' + lnId, member_id: body.party_type === 'external' ? '' : String(body.member_id || ''),
        principal: lPrin, profit_rate: Number(body.profit_rate || 0), emi_count: Math.max(1, Number(body.emi_count || 10)),
        paid_amount: 0, status: 'active', due_day: Number(body.due_day || 10), disbursed_at: now, updated_at: now, meta_json: JSON.stringify(lm)
      });
      sObj.ledger.push({
        tx_id: FS.uuid('TXL'), client_uuid: 'TX_' + lnId, member_id: body.party_type === 'external' ? '' : String(body.member_id || ''),
        type: lDir === 'taken' ? 'loan_taken' : 'loan_disburse', amount: lPrin, account_type: lAcc,
        period: FS.curPeriod(), is_advance: 'no', note: (lDir === 'taken' ? 'সমিতি ঋণ গ্রহণ: ' : 'ঋণ প্রদান: ') + (body.party_name || body.member_id || ''),
        collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now
      });
      saveLocalDB(db);
      return { ok: true, loan_id: lnId, message: 'ঋণ রেকর্ড সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'loan_advanced_repay') {
      if (!resolveLocalPerms(myMem).can_collect) return { ok: false, error: 'অনুমতি নেই' };
      var tLn = (sObj.loans || []).find(function(x) { return x.loan_id === body.loan_id; });
      if (!tLn) return { ok: false, error: 'ঋণ পাওয়া যায়নি' };
      var pp = Math.max(0, Number(body.principal_amount || 0));
      var ip = Math.max(0, Number(body.interest_amount || 0));
      if (pp + ip <= 0) return { ok: false, error: 'আসল বা সুদ দিন' };
      var tlm = {}; try { tlm = JSON.parse(tLn.meta_json || '{}'); } catch (e) {}
      var tDir = tlm.direction === 'taken' ? 'taken' : 'given';
      tlm.principal_paid = Number(tlm.principal_paid || 0) + pp;
      tlm.interest_paid = Number(tlm.interest_paid || 0) + ip;
      if (!Array.isArray(tlm.emi_marks)) tlm.emi_marks = [];
      if (body.emi_index && tlm.emi_marks.indexOf(Number(body.emi_index)) === -1) tlm.emi_marks.push(Number(body.emi_index));
      tLn.paid_amount = Number(tLn.paid_amount || 0) + pp + ip;
      var totDueL = Number(tLn.principal || 0) * (1 + Number(tLn.profit_rate || 0) / 100);
      if (tlm.principal_paid >= Number(tLn.principal || 0) || tLn.paid_amount >= totDueL) tLn.status = 'closed';
      tLn.meta_json = JSON.stringify(tlm);
      tLn.updated_at = now;
      var rAcc = body.account_type || 'cash';
      if (tDir === 'given') {
        if (pp > 0) sObj.ledger.push({ tx_id: FS.uuid('TXLR'), client_uuid: 'LRP_' + now, member_id: tLn.member_id || '', type: 'loan_repay', amount: pp, account_type: rAcc, period: FS.curPeriod(), is_advance: 'no', note: 'ঋণের আসল ফেরত', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
        if (ip > 0) sObj.ledger.push({ tx_id: FS.uuid('TXLI'), client_uuid: 'LRI_' + now, member_id: tLn.member_id || '', type: 'office_income', amount: ip, account_type: rAcc, period: FS.curPeriod(), is_advance: 'no', note: 'ঋণের সুদ/মুনাফা আয়', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
      } else {
        if (pp > 0) sObj.ledger.push({ tx_id: FS.uuid('TXLT'), client_uuid: 'LTP_' + now, member_id: '', type: 'loan_taken_repay', amount: pp, account_type: rAcc, period: FS.curPeriod(), is_advance: 'no', note: 'দেনা পরিশোধ', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
        if (ip > 0) sObj.ledger.push({ tx_id: FS.uuid('TXLE'), client_uuid: 'LTI_' + now, member_id: '', type: 'office_expense', amount: ip, account_type: rAcc, period: FS.curPeriod(), is_advance: 'no', note: 'গৃহীত ঋণের সুদ ব্যয়', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
      }
      saveLocalDB(db);
      return { ok: true, status: tLn.status, message: 'ঋণ পরিশোধ সম্পন্ন ✓' };
    }

    if (action === 'fine_waiver_add') {
      if (!isAdmin) return { ok: false, error: 'অনুমতি নেই' };
      sObj.governance = sObj.governance || [];
      var fwId = FS.uuid('FW');
      var fwPer = FS.normalizePeriod(body.period || FS.curPeriod());
      sObj.governance.push({ gov_id: fwId, kind: 'fine_waiver', ref_no: fwPer, title: body.member_name || body.member_id, record_date: new Date().toISOString().slice(0, 10), status: 'approved', meta_json: JSON.stringify({ member_id: body.member_id, member_name: body.member_name, period: fwPer, reason: body.reason }), created_by: curUser.name, created_at: now, updated_at: now });
      saveLocalDB(db);
      return { ok: true, gov_id: fwId, message: 'জরিমানা মওকুফ রেকর্ড হয়েছে ✓' };
    }

    if (action === 'meeting_save') {
      if (!isAdmin) return { ok: false, error: 'অনুমতি নেই' };
      sObj.governance = sObj.governance || [];
      var mtId = FS.uuid('MT');
      var mNo = String(body.meet_no || 'AGM-01');
      sObj.governance.push({ gov_id: mtId, kind: 'meeting', ref_no: mNo, title: (body.meet_type || 'মাসিক') + ' সভা (' + mNo + ')', record_date: body.meet_date || new Date().toISOString().slice(0, 10), status: body.status || 'অনুমোদিত', meta_json: JSON.stringify({ meet_type: body.meet_type || 'মাসিক', attendance: Number(body.attendance || 0), proposer: body.proposer || '', decision: body.decision || '' }), created_by: curUser.name, created_at: now, updated_at: now });
      saveLocalDB(db);
      return { ok: true, gov_id: mtId, message: 'সভার রেজোলিউশন সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'share_transfer_save') {
      if (!isAdmin) return { ok: false, error: 'অনুমতি নেই' };
      var fm = (sObj.members || []).find(function(x) { return x.member_id === body.from_member_id; });
      if (!fm) return { ok: false, error: 'দাতা সদস্য পাওয়া যায়নি' };
      var tm2 = body.to_member_id ? (sObj.members || []).find(function(x) { return x.member_id === body.to_member_id; }) : null;
      var sqty = Number(body.share_qty || 0);
      var stSt = body.status || 'খসড়া';
      if (stSt === 'সম্পন্ন') {
        if (Number(fm.shares || 0) < sqty) return { ok: false, error: 'পর্যাপ্ত শেয়ার নেই' };
        fm.shares = Math.max(0, Number((Number(fm.shares || 0) - sqty).toFixed(4)));
        if (tm2) tm2.shares = Number((Number(tm2.shares || 0) + sqty).toFixed(4));
      }
      sObj.governance = sObj.governance || [];
      var stId = FS.uuid('ST');
      sObj.governance.push({ gov_id: stId, kind: 'share_transfer', ref_no: body.resolution_no || 'ST-01', title: fm.name + ' → ' + (tm2 ? tm2.name : (body.external_to_name || 'বহিরাগত')), record_date: body.transfer_date || new Date().toISOString().slice(0, 10), status: stSt, meta_json: JSON.stringify({ from_member_id: fm.member_id, from_name: fm.name, to_member_id: tm2 ? tm2.member_id : '', to_name: tm2 ? tm2.name : (body.external_to_name || 'বহিরাগত'), share_qty: sqty, share_value: Number(body.share_value || 0), total_value: Math.round(sqty * Number(body.share_value || 0)), note: body.note || '' }), created_by: curUser.name, created_at: now, updated_at: now });
      saveLocalDB(db);
      return { ok: true, gov_id: stId, message: 'শেয়ার হস্তান্তর রেকর্ড সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'committee_save') {
      if (!isAdmin) return { ok: false, error: 'অনুমতি নেই' };
      sObj.settings.committee = Array.isArray(body.committee) ? body.committee : [];
      if (body.opening_cash !== undefined) sObj.settings.opening_cash = Math.max(0, Number(body.opening_cash || 0));
      if (body.fine_policy) sObj.settings.fine_policy = body.fine_policy;
      saveLocalDB(db);
      return { ok: true, settings: sObj.settings, message: 'কমিটি ও আর্থিক নীতিমালা সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'exit_settlement_execute') {
      if (!isOwner) return { ok: false, error: 'শুধু প্রতিষ্ঠাতা (Owner) বিদায় নিষ্পত্তি করতে পারবেন' };
      var em = (sObj.members || []).find(function(x) { return x.member_id === body.member_id; });
      if (!em || em.role === 'owner') return { ok: false, error: 'বৈধ সদস্য নির্বাচন করুন' };
      var netP = Math.max(0, Math.round(Number(body.principal || 0) + Number(body.dividend || 0) - Number(body.loan_deduct || 0) - Number(body.fine_deduct || 0)));
      var nocNo = 'NOC-' + FS.padMemberNo(em.member_no) + '-' + String(now).slice(-4);
      em.status = 'left'; em.updated_at = now;
      if (netP > 0) {
        sObj.ledger.push({ tx_id: FS.uuid('TXEX'), client_uuid: 'EXIT_' + em.member_id + '_' + now, member_id: em.member_id, type: 'withdraw', amount: netP, account_type: body.account_type || 'cash', period: FS.curPeriod(), is_advance: 'no', note: nocNo + ' • চূড়ান্ত নিষ্পত্তি', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
      }
      var nocObj = { noc_no: nocNo, member_id: em.member_id, member_name: em.name, member_no: FS.padMemberNo(em.member_no), principal: Number(body.principal || 0), dividend: Number(body.dividend || 0), loan_deduct: Number(body.loan_deduct || 0), fine_deduct: Number(body.fine_deduct || 0), net_payable: netP, account_type: body.account_type || 'cash', note: body.note || '', settled_by: curUser.name, settled_at: now };
      sObj.governance = sObj.governance || [];
      sObj.governance.push({ gov_id: FS.uuid('EX'), kind: 'exit_settlement', ref_no: nocNo, title: em.name + ' — চূড়ান্ত নিষ্পত্তি', record_date: new Date().toISOString().slice(0, 10), status: 'সম্পন্ন', meta_json: JSON.stringify(nocObj), created_by: curUser.name, created_at: now, updated_at: now });
      saveLocalDB(db);
      return { ok: true, noc: nocObj, message: 'বিদায় নিষ্পত্তি সম্পন্ন ও ডিজিটাল NOC প্রস্তুত ✓' };
    }

    if (action === 'fiscal_year_close') {
      if (!isOwner) return { ok: false, error: 'শুধু প্রতিষ্ঠাতা (Owner) অর্থবছর লক করতে পারবেন' };
      var fy = String(body.fiscal_year || '').replace(/[^0-9]/g, '').slice(0, 4);
      if (fy.length !== 4) return { ok: false, error: 'সঠিক ৪ ডিজিটের অর্থবছর দিন' };
      sObj.settings.locked_years = Array.isArray(sObj.settings.locked_years) ? sObj.settings.locked_years : [];
      if (body.unlock) sObj.settings.locked_years = sObj.settings.locked_years.filter(function(y) { return y !== fy; });
      else if (sObj.settings.locked_years.indexOf(fy) === -1) sObj.settings.locked_years.push(fy);
      sObj.governance = sObj.governance || [];
      sObj.governance.push({ gov_id: FS.uuid('FY'), kind: 'fiscal_close', ref_no: fy, title: 'অর্থবছর ' + fy + (body.unlock ? ' আনলক' : ' ক্লোজ ও লক'), record_date: new Date().toISOString().slice(0, 10), status: body.unlock ? 'আনলক' : 'লকড', meta_json: JSON.stringify({ fiscal_year: fy, closing_balance: Number(body.closing_balance || 0), unlock: !!body.unlock }), created_by: curUser.name, created_at: now, updated_at: now });
      saveLocalDB(db);
      return { ok: true, locked_years: sObj.settings.locked_years, message: 'অর্থবছর ' + fy + (body.unlock ? ' আনলক হয়েছে' : ' সফলভাবে লক হয়েছে ✓') };
    }

    if (action === 'ledger_edit_safe') {
      if (!isAdmin) return { ok: false, error: 'অনুমতি নেই' };
      var eTx = (sObj.ledger || []).find(function(x) { return x.tx_id === body.tx_id; });
      if (!eTx) return { ok: false, error: 'লেনদেন পাওয়া যায়নি' };
      var lYrs = (sObj.settings && Array.isArray(sObj.settings.locked_years)) ? sObj.settings.locked_years : [];
      var oPer = FS.normalizePeriod(eTx.period || '');
      var nPer = body.period ? FS.normalizePeriod(body.period) : oPer;
      if (lYrs.indexOf(oPer.slice(0, 4)) !== -1 || lYrs.indexOf(nPer.slice(0, 4)) !== -1) {
        return { ok: false, error: 'এই অর্থবছরটি লক করা আছে — কোনো পরিবর্তন করা যাবে না।' };
      }
      var nAmt = body.amount !== undefined ? Number(body.amount) : Number(eTx.amount);
      if (nAmt <= 0) return { ok: false, error: 'অঙ্ক শূন্যের বেশি হতে হবে' };
      var nAcc = body.account_type || eTx.account_type;
      var nVoid = body.is_voided !== undefined ? (body.is_voided ? 'yes' : 'no') : eTx.is_voided;
      // Negative balance guard simulation
      var simW = { cash: Math.max(0, Number(sObj.settings.opening_cash || 0)), bkash: 0, nagad: 0, bank: 0 };
      (sObj.ledger || []).forEach(function(tx) {
        var vFlag = tx.tx_id === eTx.tx_id ? nVoid : tx.is_voided;
        if (String(vFlag) === 'yes') return;
        var aKey = simW.hasOwnProperty(tx.tx_id === eTx.tx_id ? nAcc : tx.account_type) ? (tx.tx_id === eTx.tx_id ? nAcc : tx.account_type) : 'cash';
        var vNum = tx.tx_id === eTx.tx_id ? nAmt : Number(tx.amount || 0);
        if (['installment', 'deposit', 'onetime_capital', 'fine', 'office_income', 'loan_repay', 'loan_taken', 'transfer_in', 'asset_return', 'invest_profit'].indexOf(tx.type) !== -1) simW[aKey] += vNum;
        else if (['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'transfer_out', 'asset_invest', 'invest_loss'].indexOf(tx.type) !== -1) simW[aKey] -= vNum;
      });
      if (!body.force_allow_negative) {
        var negK = ['cash', 'bkash', 'nagad', 'bank'].filter(function(k) { return simW[k] < 0; });
        if (negK.length > 0) {
          return { ok: false, negative_guard: true, error: 'নেগেটিভ ব্যালেন্স গার্ড: ' + negK.join(', ') + ' ঋণাত্মক (' + simW[negK[0]] + ') হয়ে যাবে! পরিবর্তন বাতিল করা হয়েছে।' };
        }
      }
      eTx.amount = nAmt; eTx.account_type = nAcc; eTx.period = nPer;
      if (body.note !== undefined) eTx.note = String(body.note).slice(0, 200);
      eTx.is_voided = nVoid; eTx.updated_at = now;
      pushLocalAudit(sObj, curUser, 'LEDGER_EDIT_SAFE', eTx.tx_id, { amount: nAmt, account: nAcc, voided: nVoid, reason: body.reason || '' });
      saveLocalDB(db);
      return { ok: true, wallets: simW, message: 'এন্ট্রি নিরাপদে সংশোধন ও ব্যালেন্স যাচাই সম্পন্ন ✓' };
    }

    if (action === 'fraud_scan') {
      if (['owner', 'admin', 'auditor'].indexOf(myMem.role) === -1) return { ok: false, error: 'অনুমতি নেই' };
      var lList = sObj.ledger || [];
      var prList = sObj.payment_requests || [];
      var fAlerts = [];
      var vCnt = lList.filter(function(x) { return String(x.is_voided) === 'yes'; }).length;
      if (vCnt >= 3 && lList.length > 0 && (vCnt / lList.length) > 0.2) {
        fAlerts.push({ severity: 'high', code: 'HIGH_VOID_RATE', title: 'অস্বাভাবিক বেশি বাতিল (Void) এন্ট্রি', detail: vCnt + 'টি লেনদেন বাতিল করা হয়েছে।' });
      }
      var trxMap = {};
      prList.forEach(function(pr) {
        var t = String(pr.trx_id || '').trim().toUpperCase();
        if (t.length >= 4) {
          if (trxMap[t]) fAlerts.push({ severity: 'high', code: 'DUP_TRX_ID', title: 'ডুপ্লিকেট TrxID', detail: 'TrxID ' + t + ' একাধিকবার ব্যবহৃত হয়েছে।' });
          trxMap[t] = true;
        }
      });
      return { ok: true, scanned_tx: lList.length, scanned_payreqs: prList.length, alerts: fAlerts, clean: fAlerts.length === 0, scanned_at: now };
    }

    if (action === 'chat_pull') {
      var sinceC = Number(body.since_ts || 0);
      var safeSinceC = sinceC > 0 ? Math.max(0, sinceC - 3000) : 0;
      var filteredChat = (sObj.chat || []).filter(function(cm) {
        if (safeSinceC > 0 && Number(cm.updated_at || cm.created_at || 0) <= safeSinceC) return false;
        var chN = String(cm.channel || 'general');
        var isComm = ['owner', 'admin', 'cashier', 'auditor'].indexOf(myMem.role) !== -1 || resolveLocalPerms(myMem).can_view_audit;
        if (chN === 'admin_room' && !isComm) return false;
        if (chN.indexOf('dm::') === 0 || chN.indexOf('dm_') === 0) {
          var pts = chN.indexOf('dm::') === 0 ? chN.split('::') : [];
          var inP = pts.length === 3 ? (pts[1] === uid || pts[2] === uid) : (chN.indexOf(uid) !== -1);
          if (!inP && cm.sender_id !== uid) return false;
        }
        return true;
      });
      return { ok: true, server_ts: now, chat: filteredChat, is_delta: sinceC > 0 };
    }

    if (action === 'sync_pull') {
      var pReqs = db.join_requests.filter(function(r) { return r.somity_id === targetSomityId && r.status === 'pending'; });
      return {
        ok: true, server_ts: now, role: myMem.role, my_perms: resolveLocalPerms(myMem), app_config: db.app_config,
        settings: sObj.settings, policies: sObj.policies, policy_acks: sObj.policy_acks,
        accounts_summary: sObj.accounts_summary || [],
        members: sObj.members, ledger: sObj.ledger, loans: sObj.loans,
        schemes: sObj.schemes,
        chat: (sObj.chat || []).filter(function(cm) {
          var chN = String(cm.channel || 'general');
          var isComm = ['owner', 'admin', 'cashier', 'auditor'].indexOf(myMem.role) !== -1 || resolveLocalPerms(myMem).can_view_audit;
          if (chN === 'admin_room' && !isComm) return false;
          if (chN.indexOf('dm::') === 0 || chN.indexOf('dm_') === 0) {
            var pts = chN.indexOf('dm::') === 0 ? chN.split('::') : [];
            var inP = pts.length === 3 ? (pts[1] === uid || pts[2] === uid) : (chN.indexOf(uid) !== -1);
            if (!inP && cm.sender_id !== uid) return false;
          }
          return true;
        }),
        audit: sObj.audit,
        payment_channels: sObj.payment_channels || [],
        payment_requests: resolveLocalPerms(myMem).can_collect
          ? (sObj.payment_requests || [])
          : (sObj.payment_requests || []).filter(function(pr) { return pr.user_id === uid; }),
        bank_requests: resolveLocalPerms(myMem).can_collect
          ? (sObj.bank_requests || [])
          : (sObj.bank_requests || []).filter(function(br) { return br.member_id === myMem.member_id; }),
        bank_accounts: sObj.bank_accounts || [],
        bank_txns: sObj.bank_txns || [],
        assets: sObj.assets || [],
        governance: sObj.governance || [],
        join_requests: isAdmin ? pReqs : [],
        is_delta: false
      };
    }

    if (action === 'sync_push') {
      var ops = Array.isArray(body.ops) ? body.ops : [];
      var applied = [];
      var myP = resolveLocalPerms(myMem);
      var isStaff = !!myP.can_collect;
      var isCashierPlus = !!myP.can_manage_loans;
      var ledgerTouched = false;

      ops.forEach(function(op, idx) {
        var uuid = String(op.client_uuid || '');
        var kind = String(op.kind || '');
        var p = op.payload || {};

        if (kind === 'ledger_add') {
          if (!isStaff) return;
          var amt = Number(p.amount || 0);
          if (amt <= 0) { applied.push(uuid); return; }
          var lYrs = (sObj.settings && Array.isArray(sObj.settings.locked_years)) ? sObj.settings.locked_years : [];
          if (lYrs.indexOf(FS.normalizePeriod(p.period || FS.curPeriod()).slice(0, 4)) !== -1) { applied.push(uuid); return; }
          if (!sObj.ledger.some(function(x) { return x.client_uuid === uuid; })) {
            var acc = ['cash', 'bkash', 'nagad', 'bank'].indexOf(p.account_type) !== -1 ? p.account_type : 'cash';
            sObj.ledger.push({
              tx_id: FS.uuid('TX') + '_' + idx,
              client_uuid: uuid,
              member_id: String(p.member_id || ''),
              type: String(p.type || 'installment'),
              amount: amt,
              account_type: acc,
              period: FS.normalizePeriod(p.period || FS.curPeriod()),
              is_advance: p.is_advance ? 'yes' : 'no',
              note: String(p.note || '').slice(0, 200),
              collected_by: String(p.collected_by || curUser.name),
              is_voided: 'no',
              created_by: uid,
              created_at: now + idx,
              updated_at: now + idx
            });
            ledgerTouched = true;
          }
          applied.push(uuid);
        } else if (kind === 'ledger_void') {
          if (!isAdmin) return;
          var targetTx = sObj.ledger.find(function(x) { return x.tx_id === p.tx_id; });
          if (targetTx && String(targetTx.is_voided) !== 'yes') {
            targetTx.is_voided = 'yes';
            targetTx.updated_at = now;
            pushLocalAudit(sObj, curUser, 'LEDGER_VOID', p.tx_id, { reason: p.reason || '', amount: targetTx.amount });
            ledgerTouched = true;
          }
          applied.push(uuid);
        } else if (kind === 'loan_create') {
          if (!isCashierPlus) return;
          if (!sObj.loans.some(function(x) { return x.client_uuid === uuid; })) {
            sObj.loans.push({
              loan_id: FS.uuid('LN') + '_' + idx,
              client_uuid: uuid,
              member_id: String(p.member_id || ''),
              principal: Number(p.principal || 0),
              profit_rate: Number(p.profit_rate || 0),
              emi_count: Math.max(1, Number(p.emi_count || 12)),
              paid_amount: 0,
              status: 'active',
              due_day: Math.max(1, Math.min(28, Number(p.due_day || 10))),
              disbursed_at: now,
              updated_at: now
            });
            pushLocalAudit(sObj, curUser, 'LOAN_CREATE', p.member_id, { principal: Number(p.principal || 0) });
          }
          applied.push(uuid);
        } else if (kind === 'loan_repay') {
          if (!isStaff) return;
          var ln = sObj.loans.find(function(x) { return x.loan_id === p.loan_id; });
          if (ln) {
            ln.paid_amount = Number(ln.paid_amount || 0) + Number(p.amount || 0);
            var totDue = Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100);
            if (ln.paid_amount >= totDue) ln.status = 'closed';
            ln.updated_at = now;
          }
          applied.push(uuid);
        } else if (kind === 'dividend_distribute') {
          if (!isAdmin) return;
          var perShare = Number(p.per_share_amount || 0);
          if (perShare > 0) {
            var activeM = (sObj.members || []).filter(function(m) { return m.status === 'active'; });
            activeM.forEach(function(m, mIdx) {
              var shCnt = Math.max(1, Number(m.shares || 1));
              var divUuid = uuid + '_' + m.member_id;
              if (!sObj.ledger.some(function(x) { return x.client_uuid === divUuid; })) {
                sObj.ledger.push({
                  tx_id: FS.uuid('DIV') + '_' + mIdx,
                  client_uuid: divUuid,
                  member_id: m.member_id,
                  type: 'dividend',
                  amount: perShare * shCnt,
                  account_type: 'cash',
                  period: FS.normalizePeriod(p.period || FS.curPeriod()),
                  is_advance: 'no',
                  note: 'বার্ষিক শেয়ার লভ্যাংশ (' + FS.toBn(shCnt) + ' শেয়ার)',
                  collected_by: curUser.name,
                  is_voided: 'no',
                  created_by: uid,
                  created_at: now + mIdx,
                  updated_at: now + mIdx
                });
              }
            });
            pushLocalAudit(sObj, curUser, 'DIVIDEND_DISTRIBUTE', p.period || FS.curPeriod(), { per_share: perShare, members: activeM.length });
            ledgerTouched = true;
          }
          applied.push(uuid);
        } else if (kind === 'scheme_upsert') {
          if (!isStaff) return;
          sObj.schemes.push({
            item_id: String(p.item_id || (FS.uuid('SC') + '_' + idx)),
            kind: String(p.kind || 'dps'),
            title: String(p.title || ''),
            member_id: String(p.member_id || ''),
            amount: Number(p.amount || 0),
            meta_json: JSON.stringify(p.meta || {}),
            status: String(p.status || 'active'),
            created_at: now,
            updated_at: now
          });
          if (p.kind === 'officer_handover') {
            pushLocalAudit(sObj, curUser, 'OFFICER_HANDOVER', p.member_id || curUser.name, { amount: Number(p.amount || 0), title: p.title || '' });
          }
          applied.push(uuid);
        } else if (kind === 'chat_send') {
          var ch = String(p.channel || 'general');
          if (ch === 'announcements' && !myP.can_post_notice) return;
          if (ch === 'admin_room' && !myP.can_view_audit && !isCashierPlus) return;
          var dmTarget = '';
          if (ch.indexOf('dm::') === 0 || ch.indexOf('dm_') === 0) {
            var dp = ch.indexOf('dm::') === 0 ? ch.split('::') : [];
            if (dp.length !== 3 || !dp[1] || !dp[2] || dp[1] === dp[2]) { applied.push(uuid); return; }
            if (dp[1] !== uid && dp[2] !== uid) { applied.push(uuid); return; }
            dmTarget = dp[1] === uid ? dp[2] : dp[1];
            if (p.dm_to_id && p.dm_to_id === uid) { applied.push(uuid); return; }
          }
          if (!sObj.chat.some(function(x) { return x.client_uuid === uuid; })) {
            var cMeta = { reactions: {} };
            if (p.media_type && p.media_url) { cMeta.media_type = p.media_type; cMeta.media_url = String(p.media_url).slice(0, 44000); }
            if (dmTarget) { cMeta.dm_to_id = dmTarget; cMeta.dm_to_name = p.dm_to_name || ''; }
            if (p.encrypted) cMeta.encrypted = true;
            sObj.chat.push({
              msg_id: FS.uuid('MSG') + '_' + idx,
              client_uuid: uuid,
              channel: ch,
              sender_id: uid,
              sender_name: curUser.name,
              text: String(p.text || '').slice(0, 2400),
              reply_to: String(p.reply_to || ''),
              poll_json: p.poll ? JSON.stringify(p.poll) : '',
              is_pinned: p.is_pinned ? 'yes' : 'no',
              meta_json: JSON.stringify(cMeta),
              created_at: now + idx,
              updated_at: now + idx
            });
          }
          applied.push(uuid);
        } else if (kind === 'chat_react') {
          var rm = (sObj.chat || []).find(function(x) { return x.msg_id === p.msg_id; });
          if (rm) {
            var rMeta = {};
            try { rMeta = JSON.parse(rm.meta_json || '{}'); } catch (e) {}
            rMeta.reactions = rMeta.reactions || {};
            var emo = String(p.emoji || '👍').slice(0, 8);
            var arr = Array.isArray(rMeta.reactions[emo]) ? rMeta.reactions[emo] : [];
            var pos = arr.indexOf(uid);
            if (pos === -1) arr.push(uid); else arr.splice(pos, 1);
            if (arr.length) rMeta.reactions[emo] = arr; else delete rMeta.reactions[emo];
            rm.meta_json = JSON.stringify(rMeta);
            rm.updated_at = now;
          }
          applied.push(uuid);
        } else if (kind === 'chat_pin') {
          if (!isAdmin) return;
          var pm = (sObj.chat || []).find(function(x) { return x.msg_id === p.msg_id; });
          if (pm) {
            pm.is_pinned = p.is_pinned ? 'yes' : 'no';
            pm.updated_at = now;
          }
          applied.push(uuid);
        } else if (kind === 'poll_vote') {
          var vm = (sObj.chat || []).find(function(x) { return x.msg_id === p.msg_id; });
          if (vm && vm.poll_json) {
            try {
              var pollObj = JSON.parse(vm.poll_json);
              pollObj.votes = pollObj.votes || {};
              pollObj.votes[uid] = Number(p.option_index || 0);
              vm.poll_json = JSON.stringify(pollObj);
              vm.updated_at = now;
            } catch (e) {}
          }
          applied.push(uuid);
        }
      });

      if (ledgerTouched) {
        var w = { cash: 0, bkash: 0, nagad: 0, bank: 0 };
        (sObj.ledger || []).forEach(function(tx) {
          if (String(tx.is_voided) === 'yes') return;
          var a = w.hasOwnProperty(tx.account_type) ? tx.account_type : 'cash';
          var v = Number(tx.amount || 0);
          if (['installment', 'deposit', 'onetime_capital', 'fine', 'office_income', 'loan_repay', 'loan_taken', 'transfer_in', 'asset_return', 'invest_profit'].indexOf(tx.type) !== -1) w[a] += v;
          else if (['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'transfer_out', 'asset_invest', 'invest_loss'].indexOf(tx.type) !== -1) w[a] -= v;
        });
        sObj.accounts_summary = [
          { account_type: 'cash', balance: w.cash, updated_at: now },
          { account_type: 'bkash', balance: w.bkash, updated_at: now },
          { account_type: 'nagad', balance: w.nagad, updated_at: now },
          { account_type: 'bank', balance: w.bank, updated_at: now }
        ];
      }

      saveLocalDB(db);
      return { ok: true, applied_uuids: applied, server_ts: now };
    }

    if (action === 'backup_create') {
      if (!isAdmin) return { ok: false, error: 'ব্যাকআপ তৈরির অনুমতি শুধু Owner/Admin-এর' };
      var prefix = String(body.prefix || 'backup_');
      var list = FS.Store.getTenant(uid, targetSomityId, 'local_backups', []);
      var stamp = new Date(now).toISOString().replace(/[-:T]/g, '').slice(0, 14);
      var fname = prefix + stamp + '.json';
      var snap = {
        file_id: FS.uuid('BK'),
        name: fname,
        somity_id: targetSomityId,
        created_at: now,
        size: JSON.stringify(sObj).length,
        data: JSON.parse(JSON.stringify(sObj))
      };
      list.unshift(snap);
      // 7-day rotation for automatic backups while preserving safety snapshots
      var autoOnly = list.filter(function(b) { return b.name.indexOf('backup_') === 0; }).slice(0, 7);
      var safetyOnly = list.filter(function(b) { return b.name.indexOf('backup_') !== 0; }).slice(0, 5);
      var merged = autoOnly.concat(safetyOnly).sort(function(a, b) { return b.created_at - a.created_at; });
      FS.Store.setTenant(uid, targetSomityId, 'local_backups', merged);
      return { ok: true, file_id: snap.file_id, file_name: snap.name, created_at: now };
    }

    if (action === 'backup_list') {
      if (!isAdmin) return { ok: false, error: 'ব্যাকআপ তালিকা দেখার অনুমতি নেই' };
      var list2 = FS.Store.getTenant(uid, targetSomityId, 'local_backups', []);
      return {
        ok: true,
        backups: list2.map(function(b) {
          return { file_id: b.file_id, name: b.name, size: b.size || 0, created_at: b.created_at };
        })
      };
    }

    if (action === 'backup_restore') {
      if (!isOwner) return { ok: false, error: 'শুধু প্রতিষ্ঠাতা (Owner) ব্যাকআপ রিস্টোর করতে পারবেন' };
      // Mandatory Pre-Restore Safety Snapshot
      var curList = FS.Store.getTenant(uid, targetSomityId, 'local_backups', []);
      curList.unshift({
        file_id: FS.uuid('SAFE'),
        name: 'pre_restore_safety_' + new Date(now).toISOString().slice(0, 10) + '.json',
        somity_id: targetSomityId,
        created_at: now,
        size: JSON.stringify(sObj).length,
        data: JSON.parse(JSON.stringify(sObj))
      });
      FS.Store.setTenant(uid, targetSomityId, 'local_backups', curList.slice(0, 12));

      var restored = null;
      if (body.file_id) {
        var foundBk = curList.find(function(b) { return b.file_id === body.file_id; });
        if (foundBk) restored = foundBk.data;
      } else if (body.snapshot_json) {
        var rawSnap = typeof body.snapshot_json === 'string' ? JSON.parse(body.snapshot_json) : body.snapshot_json;
        if (rawSnap && rawSnap.settings && Array.isArray(rawSnap.members)) {
          restored = rawSnap;
        }
      }
      if (!restored) return { ok: false, error: 'রিস্টোর ফাইল বা ফরম্যাট সঠিক নয়' };
      db.somities[targetSomityId] = restored;
      pushLocalAudit(db.somities[targetSomityId], curUser, 'CLOUD_RESTORE', targetSomityId, { source: body.file_id || 'local_upload' });
      saveLocalDB(db);
      return { ok: true, message: 'ব্যাকআপ সফলভাবে রিস্টোর হয়েছে (আগের অবস্থার সেফটি কপি সংরক্ষিত আছে)' };
    }

    return { ok: false, error: 'অজানা অ্যাকশন: ' + action };
  }

  FS.Api = {
    isCloudMode: function() { return !!FS.getApiUrl(); },
    fastPing: async function(somityIdsCsv) {
      var ids = String(somityIdsCsv || '').trim();
      if (!ids) return { ok: true, pings: {}, server_ts: Date.now() };
      var url = FS.getApiUrl();
      if (!url) {
        var db = getLocalDB();
        var pings = {};
        ids.split(',').forEach(function(id) {
          var so = db.somities[id.trim()];
          if (so) {
            var maxTs = (so.chat || []).reduce(function(acc, m) {
              return Math.max(acc, Number(m.updated_at || m.created_at || 0));
            }, 0);
            pings[id.trim()] = { ts: maxTs, type: 'chat', ch_type: 'chat', by_uid: '', target_uid: '', title: 'ফ্রেন্ডস সমবায় সমিতি', label: 'সমিতি চ্যাটে নতুন বার্তা এসেছে' };
          }
        });
        return { ok: true, pings: pings, server_ts: Date.now() };
      }
      try {
        var pingUrl = url + (url.indexOf('?') === -1 ? '?' : '&') + 'a=ping&ids=' + encodeURIComponent(ids);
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
        return localDispatch(action, body);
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


/* === MODULE: core/auth-session.js === */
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
      return !!(s && s.user && s.is_app_admin === true && FS.normalizePhone(s.user.phone) === FS.SUPER_ADMIN_PHONE);
    },
    getAppConfig: function() {
      var s = FS.Auth.getSession();
      return (s && s.app_config) || { feature_flags: {}, broadcast_notice: '', apk_update: {} };
    },
    saveSession: function(data) {
      FS.Store.setGlobal('session', data);
      if (global.FriendsBridge && typeof global.FriendsBridge.saveUserSession === 'function') {
        var ids = (data.somities || []).map(function(s) { return s.somity_id; }).join(',');
        global.FriendsBridge.saveUserSession(data.user.user_id, ids);
      }
    },
    clearSession: function() {
      FS.Store.removeGlobal('session');
      if (global.FriendsBridge && typeof global.FriendsBridge.saveUserSession === 'function') {
        global.FriendsBridge.saveUserSession('', '');
      }
    },
    register: async function(name, phone, pin, recovery) {
      var ph = FS.normalizePhone(phone);
      var pinHash = await FS.Auth.hashPin(ph, pin);
      var res = await FS.Api.call('register', {
        name: String(name || '').trim(),
        phone: ph,
        pin: String(pin || '').trim(),
        pin_hash: pinHash,
        recovery_answer: String(recovery || '').trim()
      });
      if (res.ok) {
        FS.Auth.saveSession({
          user: res.user,
          is_app_admin: !!res.is_app_admin,
          app_config: res.app_config || {},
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


/* === MODULE: core/sync-queue.js === */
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
          since_ts: fullPull ? 0 : (cur.last_sync_ts || 0)
        });
        if (!pullRes.ok) return pullRes;

        if (pullRes.app_config) {
          s.app_config = pullRes.app_config;
          FS.Auth.saveSession(s);
          if (FS.Updater && pullRes.app_config.apk_update) FS.Updater.checkAndEnforce(pullRes.app_config.apk_update);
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
          chat: mergeChatMessages(cur.chat || [], pullRes.chat || [], pullRes.is_delta),
          audit: pullRes.is_delta ? mergeById(cur.audit, pullRes.audit, 'audit_id') : (pullRes.audit || []),
          payment_channels: pullRes.payment_channels || cur.payment_channels || [],
          payment_requests: pullRes.payment_requests || cur.payment_requests || [],
          bank_requests: pullRes.bank_requests || cur.bank_requests || [],
          bank_accounts: pullRes.bank_accounts || cur.bank_accounts || [],
          bank_txns: pullRes.bank_txns || cur.bank_txns || [],
          assets: pullRes.assets || cur.assets || [],
          governance: pullRes.governance || cur.governance || [],
          join_requests: pullRes.join_requests || [],
          last_sync_ts: pullRes.server_ts || Date.now(),
          last_chat_sync_ts: pullRes.server_ts || Date.now()
        };
        FS.Store.saveSomityState(uid, somityId, next);
        FS.Sync.autoLocalSnapshotDaily(uid, somityId, next);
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


/* === MODULE: core/ui-dialogs.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  FS.UI = {
    toast: function(msg) {
      var root = document.getElementById('toast-root');
      if (!root) return;
      root.innerHTML = '<div class="toast-msg">' + FS.esc(msg) + '</div>';
      clearTimeout(FS.UI._t);
      FS.UI._t = setTimeout(function() { root.innerHTML = ''; }, 2600);
    },
    openModal: function(title, bodyHtml, onBind) {
      var root = document.getElementById('modal-root');
      root.innerHTML =
        '<div class="modal-backdrop" id="fs-modal-bg">' +
          '<div class="modal-sheet">' +
            '<div class="row-between" style="margin-bottom:12px;">' +
              '<h3 style="margin:0;font-size:17px;">' + FS.esc(title) + '</h3>' +
              '<button class="btn btn-sm" id="fs-modal-close">✕</button>' +
            '</div>' +
            '<div id="fs-modal-body">' + bodyHtml + '</div>' +
          '</div>' +
        '</div>';
      document.getElementById('fs-modal-close').onclick = FS.UI.closeModal;
      document.getElementById('fs-modal-bg').onclick = function(e) {
        if (e.target.id === 'fs-modal-bg') FS.UI.closeModal();
      };
      if (typeof onBind === 'function') onBind(document.getElementById('fs-modal-body'));
    },
    closeModal: function() {
      var root = document.getElementById('modal-root');
      if (root) root.innerHTML = '';
    },
    compressImageFile: function(file, maxSize) {
      return new Promise(function(resolve, reject) {
        var reader = new FileReader();
        reader.onload = function(ev) {
          var img = new Image();
          img.onload = function() {
            var dim = maxSize || 180;
            var w = img.width, h = img.height;
            if (w > h && w > dim) { h = Math.round(h * dim / w); w = dim; }
            else if (h > dim) { w = Math.round(w * dim / h); h = dim; }
            var c = document.createElement('canvas');
            c.width = w; c.height = h;
            c.getContext('2d').drawImage(img, 0, 0, w, h);
            resolve(c.toDataURL('image/jpeg', 0.68));
          };
          img.onerror = reject;
          img.src = ev.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    },
    sendFreeSms: function(phone, message) {
      var clean = String(phone || '').replace(/[^0-9+]/g, '');
      if (global.FriendsBridge && typeof global.FriendsBridge.openSms === 'function') {
        global.FriendsBridge.openSms(clean, message);
        return;
      }
      window.location.href = 'sms:' + clean + '?body=' + encodeURIComponent(message);
    },
    sendFreeWhatsApp: function(phone, message) {
      var digits = String(phone || '').replace(/[^0-9]/g, '');
      if (digits.length === 11 && digits.indexOf('01') === 0) digits = '88' + digits;
      var url = 'https://wa.me/' + digits + '?text=' + encodeURIComponent(message);
      if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') {
        global.FriendsBridge.openExternalUrl(url);
        return;
      }
      window.open(url, '_blank');
    }
  };
})(window);


/* === MODULE: core/app-lock.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var unlockedThisSession = false;
  var bgTimestamp = 0;

  function lockKey(uid) {
    return 'fs_v1::' + (uid || 'anon') + '::global::applock_hash';
  }

  FS.AppLock = {
    isEnabled: function() {
      var s = FS.Auth ? FS.Auth.getSession() : null;
      if (!s || !s.user) return false;
      return !!localStorage.getItem(lockKey(s.user.user_id));
    },

    enable: async function(pin4) {
      var s = FS.Auth.getSession();
      if (!s || !s.user) return { ok: false, error: 'লগইন নেই' };
      var clean = String(pin4 || '').replace(/[^0-9]/g, '');
      if (clean.length !== 4) return { ok: false, error: 'ঠিক ৪ ডিজিটের নম্বর দিন' };
      var h = await FS.Auth.hashPin(s.user.phone + ':applock', clean);
      localStorage.setItem(lockKey(s.user.user_id), h);
      unlockedThisSession = true;
      return { ok: true };
    },

    disable: function() {
      var s = FS.Auth.getSession();
      if (!s || !s.user) return;
      localStorage.removeItem(lockKey(s.user.user_id));
      unlockedThisSession = true;
    },

    verify: async function(pin4) {
      var s = FS.Auth.getSession();
      if (!s || !s.user) return false;
      var saved = localStorage.getItem(lockKey(s.user.user_id));
      if (!saved) return true;
      var h = await FS.Auth.hashPin(s.user.phone + ':applock', String(pin4 || '').replace(/[^0-9]/g, ''));
      return h === saved;
    },

    checkAndShowIfNeeded: function(force) {
      if (!FS.AppLock.isEnabled()) return;
      if (unlockedThisSession && !force) return;
      if (document.getElementById('fs-applock-overlay')) return;

      var s = FS.Auth.getSession();
      var div = document.createElement('div');
      div.id = 'fs-applock-overlay';
      div.className = 'applock-overlay';
      div.innerHTML =
        '<div class="neo-card applock-card">' +
          '<img src="./icon-192.png" width="58" height="58" style="border-radius:16px;box-shadow:var(--shadow-out-sm);" alt="" />' +
          '<h3 style="margin:10px 0 2px;">অ্যাপ লক করা আছে</h3>' +
          '<div class="muted" style="margin-bottom:14px;">' + FS.esc(s && s.user ? s.user.name : '') + ' — ৪-ডিজিট কুইক PIN দিন</div>' +
          '<input id="al-pin-input" type="password" inputmode="numeric" maxlength="4" class="neo-input applock-input" placeholder="• • • •" />' +
          '<div id="al-err" class="muted" style="color:var(--accent);min-height:18px;margin:6px 0;"></div>' +
          '<button id="btn-al-unlock" class="btn btn-coral" style="width:100%;">আনলক করুন</button>' +
          '<button id="btn-al-logout" class="btn btn-sm" style="width:100%;margin-top:10px;">PIN ভুলে গেছেন? লগআউট করুন</button>' +
        '</div>';
      document.body.appendChild(div);

      var inp = document.getElementById('al-pin-input');
      var err = document.getElementById('al-err');
      async function tryUnlock() {
        var ok = await FS.AppLock.verify(inp.value);
        if (ok) {
          unlockedThisSession = true;
          div.remove();
        } else {
          err.textContent = 'ভুল ৪-ডিজিট PIN!';
          inp.value = '';
          inp.focus();
        }
      }
      document.getElementById('btn-al-unlock').onclick = tryUnlock;
      inp.oninput = function() {
        if (inp.value.replace(/[^0-9]/g, '').length === 4) tryUnlock();
      };
      document.getElementById('btn-al-logout').onclick = async function() {
        FS.AppLock.disable();
        div.remove();
        await FS.Auth.logout();
        FS.App.activeSomityId = null;
        FS.App.route();
      };
      setTimeout(function() { if (inp) inp.focus(); }, 60);
    },

    initResumeGuard: function() {
      document.addEventListener('visibilitychange', function() {
        if (document.hidden) {
          bgTimestamp = Date.now();
        } else if (bgTimestamp > 0 && (Date.now() - bgTimestamp) > 30000 && FS.AppLock.isEnabled()) {
          unlockedThisSession = false;
          FS.AppLock.checkAndShowIfNeeded(true);
        }
      });
    }
  };
})(window);


/* === MODULE: core/error-logger.js === */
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


/* === MODULE: core/app-updater.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var adminBypassed = false;
  var activeDownloadUrl = '';

  function hasValidHttpsUrl(url) {
    return typeof url === 'string' && url.trim().indexOf('https://') === 0;
  }

  function formatSizeMb(bytes) {
    var b = Number(bytes || 0);
    if (!b || b <= 0) return '';
    return FS.toBn((b / (1024 * 1024)).toFixed(1)) + ' MB';
  }

  function startNativeOrBrowserDownload(apk) {
    activeDownloadUrl = String((apk && apk.download_url) || '').trim();
    if (!hasValidHttpsUrl(activeDownloadUrl)) {
      return FS.UI.toast('বৈধ আপডেট ডাউনলোড লিংক পাওয়া যায়নি');
    }
    var progWrap = document.getElementById('upd-prog-wrap');
    var progFill = document.getElementById('upd-prog-fill');
    var progTxt = document.getElementById('upd-prog-txt');
    var dlBtn = document.getElementById('btn-upd-start');
    var fbBtn = document.getElementById('btn-upd-browser');

    if (global.FriendsBridge && typeof global.FriendsBridge.downloadAndInstallApk === 'function') {
      if (progWrap) progWrap.classList.remove('hidden');
      if (progFill) progFill.style.width = '4%';
      if (progTxt) progTxt.textContent = 'ডাউনলোড শুরু হচ্ছে...';
      if (dlBtn) { dlBtn.disabled = true; dlBtn.textContent = 'ডাউনলোড হচ্ছে...'; }
      if (fbBtn) fbBtn.classList.add('hidden');
      global.FriendsBridge.downloadAndInstallApk(activeDownloadUrl, String(apk.latest_version || 'latest'));
    } else if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') {
      global.FriendsBridge.openExternalUrl(activeDownloadUrl);
    } else {
      global.open(activeDownloadUrl, '_blank');
    }
  }

  global.onApkDownloadProgress = function(percent, status, dlKb, totKb) {
    var pct = Math.max(0, Math.min(100, Number(percent || 0)));
    var st = String(status || '');
    var progWrap = document.getElementById('upd-prog-wrap');
    var progFill = document.getElementById('upd-prog-fill');
    var progTxt = document.getElementById('upd-prog-txt');
    var dlBtn = document.getElementById('btn-upd-start');
    var fbBtn = document.getElementById('btn-upd-browser');

    if (progWrap) progWrap.classList.remove('hidden');
    if (progFill) progFill.style.width = pct + '%';

    if (st.indexOf('error:') === 0) {
      var errMsg = st.slice(6) || 'ডাউনলোড ব্যর্থ';
      if (progTxt) progTxt.innerHTML = '<span style="color:var(--accent);">ত্রুটি: ' + FS.esc(errMsg) + '</span>';
      if (dlBtn) { dlBtn.disabled = false; dlBtn.textContent = 'আবার চেষ্টা করুন'; }
      if (fbBtn) fbBtn.classList.remove('hidden');
      return;
    }

    if (st === 'need_permission') {
      if (progTxt) progTxt.textContent = 'অনুগ্রহ করে "Install unknown apps" চালু করে ব্যাক করুন — ইনস্টলার অটো খুলবে ✓';
      if (dlBtn) { dlBtn.disabled = false; dlBtn.textContent = 'ইনস্টল চালিয়ে যান'; }
      return;
    }

    if (st === 'installing' || st === 'ready') {
      if (progTxt) progTxt.textContent = 'ডাউনলোড ১০০% সম্পন্ন — Android ইনস্টলার খোলা হচ্ছে ✓';
      if (dlBtn) { dlBtn.disabled = false; dlBtn.textContent = 'আবার ইনস্টল করুন'; }
      return;
    }

    var kbStr = Number(totKb) > 0
      ? (' (' + FS.toBn(Math.round(Number(dlKb) / 102.4) / 10) + ' / ' + FS.toBn(Math.round(Number(totKb) / 102.4) / 10) + ' MB)')
      : (Number(dlKb) > 0 ? (' (' + FS.toBn(dlKb) + ' KB)') : '');
    if (progTxt) progTxt.textContent = 'আপডেট ডাউনলোড হচ্ছে: ' + FS.toBn(pct) + '%' + kbStr;
  };

  FS.Updater = {
    isUpdateAvailable: function(apkCfg) {
      var apk = apkCfg || (FS.Auth ? (FS.Auth.getAppConfig().apk_update || {}) : {});
      if (!apk || !apk.latest_version) return false;
      return FS.compareVersions(apk.latest_version, FS.APP_VERSION) > 0;
    },

    isMandatory: function(apkCfg) {
      var apk = apkCfg || (FS.Auth ? (FS.Auth.getAppConfig().apk_update || {}) : {});
      if (!FS.Updater.isUpdateAvailable(apk)) return false;
      if (!hasValidHttpsUrl(apk.download_url)) return false;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
      if (apk.update_mode === 'mandatory') return true;
      if (apk.min_version && FS.compareVersions(FS.APP_VERSION, apk.min_version) < 0) return true;
      return false;
    },

    checkAndEnforce: function(apkCfg) {
      var apk = apkCfg || (FS.Auth ? (FS.Auth.getAppConfig().apk_update || {}) : {});
      var existing = document.getElementById('fs-force-update-overlay');
      if (!FS.Updater.isMandatory(apk) || adminBypassed) {
        if (existing) existing.remove();
        return false;
      }
      if (existing) return true;

      var isSuper = FS.Auth && FS.Auth.isAppAdmin();
      var sizeTxt = formatSizeMb(apk.size_bytes);
      var div = document.createElement('div');
      div.id = 'fs-force-update-overlay';
      div.className = 'force-update-overlay';
      div.innerHTML =
        '<div class="neo-card force-update-card">' +
          '<img src="./icon-192.png" width="64" height="64" style="border-radius:18px;box-shadow:var(--shadow-out-sm);" alt="" />' +
          '<div style="margin-top:10px;"><span class="badge badge-coral">জরুরি আপডেট (Mandatory)</span></div>' +
          '<h2 style="margin:8px 0 4px;font-size:19px;">নতুন ভার্সন v' + FS.esc(apk.latest_version) + '</h2>' +
          '<div class="muted">আপনার বর্তমান ভার্সন v' + FS.esc(FS.APP_VERSION) + (sizeTxt ? (' • সাইজ: ' + sizeTxt) : '') + '</div>' +
          '<div class="neo-inset" style="margin:12px 0;text-align:left;font-size:12.5px;">' +
            '<strong>এই আপডেটে নতুন যা থাকছে:</strong>' +
            '<div style="margin-top:4px;white-space:pre-wrap;">' + FS.esc(apk.changelog || 'গুরুত্বপূর্ণ নিরাপত্তা ও নতুন ফিচার যুক্ত করা হয়েছে। অ্যাপ চালু রাখতে এখনই আপডেট করুন।') + '</div>' +
          '</div>' +
          '<div id="upd-prog-wrap" class="hidden" style="margin-bottom:12px;">' +
            '<div class="neo-prog-track"><div id="upd-prog-fill" class="neo-prog-fill" style="width:0%;"></div></div>' +
            '<div id="upd-prog-txt" class="muted" style="margin-top:6px;font-weight:700;">প্রস্তুত হচ্ছে...</div>' +
          '</div>' +
          '<button id="btn-upd-start" class="btn btn-coral" style="width:100%;">এখনই আপডেট ও ইনস্টল করুন</button>' +
          '<button id="btn-upd-browser" class="btn btn-sm btn-blue hidden" style="width:100%;margin-top:8px;">ব্রাউজারে ডাউনলোড করুন</button>' +
          (isSuper ? '<button id="btn-upd-sa-bypass" class="btn btn-sm" style="width:100%;margin-top:10px;">অ্যাডমিন বাইপাস (কন্ট্রোল সেন্টারে যান)</button>' : '') +
        '</div>';
      document.body.appendChild(div);

      document.getElementById('btn-upd-start').onclick = function() { startNativeOrBrowserDownload(apk); };
      document.getElementById('btn-upd-browser').onclick = function() {
        if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(apk.download_url);
        else global.open(apk.download_url, '_blank');
      };
      if (document.getElementById('btn-upd-sa-bypass')) {
        document.getElementById('btn-upd-sa-bypass').onclick = function() {
          adminBypassed = true;
          div.remove();
          if (FS.App) FS.App.openAppAdmin();
        };
      }
      return true;
    },

    openOptionalUpdateModal: function(apkCfg) {
      var apk = apkCfg || (FS.Auth ? (FS.Auth.getAppConfig().apk_update || {}) : {});
      if (!FS.Updater.isUpdateAvailable(apk)) {
        return FS.UI.toast('আপনার অ্যাপটি ইতিমধ্যেই সর্বশেষ ভার্সন (v' + FS.APP_VERSION + ') ✓');
      }
      var sizeTxt = formatSizeMb(apk.size_bytes);

      FS.UI.openModal('নতুন অ্যাপ আপডেট — v' + apk.latest_version,
        '<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
          '<div class="row-between"><span>বর্তমান ভার্সন:</span><strong>v' + FS.esc(FS.APP_VERSION) + '</strong></div>' +
          '<div class="row-between" style="margin-top:3px;"><span>নতুন ভার্সন:</span><strong style="color:var(--accent-green);">v' + FS.esc(apk.latest_version) + (sizeTxt ? (' (' + sizeTxt + ')') : '') + '</strong></div>' +
        '</div>' +
        '<div class="neo-inset" style="margin-bottom:12px;font-size:12.5px;white-space:pre-wrap;">' +
          FS.esc(apk.changelog || 'নতুন ফিচার, দ্রুতগতি ও নিরাপত্তা আপডেট যুক্ত হয়েছে। আপনার কোনো ডেটা বা লগইন মুছবে না।') +
        '</div>' +
        '<div id="upd-prog-wrap" class="hidden" style="margin-bottom:12px;">' +
          '<div class="neo-prog-track"><div id="upd-prog-fill" class="neo-prog-fill" style="width:0%;"></div></div>' +
          '<div id="upd-prog-txt" class="muted" style="margin-top:6px;font-weight:700;">প্রস্তুত হচ্ছে...</div>' +
        '</div>' +
        '<button id="btn-upd-start" class="btn btn-coral" style="width:100%;">অ্যাপের ভেতরেই ডাউনলোড ও ইনস্টল করুন</button>' +
        '<button id="btn-upd-browser" class="btn btn-sm btn-blue" style="width:100%;margin-top:8px;">ব্রাউজার দিয়ে ডাউনলোড করুন</button>',
        function() {
          document.getElementById('btn-upd-start').onclick = function() { startNativeOrBrowserDownload(apk); };
          document.getElementById('btn-upd-browser').onclick = function() {
            if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(apk.download_url);
            else global.open(apk.download_url, '_blank');
          };
        }
      );
    },

    resetBypassForTest: function() { adminBypassed = false; }
  };
})(window);


/* === MODULE: modules/launcher/index.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  var POLICY_PRESETS = {
    monthly_savings: [
      '১. প্রতি মাসের নির্ধারিত তারিখের মধ্যে নিয়মিত মাসিক সঞ্চয় কিস্তি জমা দিতে হবে।',
      '২. নির্ধারিত তারিখের পর কিস্তি দিলে নীতিমালা অনুযায়ী বিলম্ব জরিমানা প্রযোজ্য হবে।',
      '৩. পরপর ৩ মাস কিস্তি বকেয়া থাকলে কমিটি নোটিশ প্রদান করবে।',
      '৪. বছর শেষে নিট মুনাফা শেয়ার অনুপাতে সব সক্রিয় সদস্যের মধ্যে বণ্টিত হবে।'
    ],
    weekly_loan: [
      '১. প্রতি সপ্তাহে নির্ধারিত দিনে সঞ্চয় ও ঋণের কিস্তি পরিশোধ করতে হবে।',
      '২. ঋণ নেওয়ার জন্য ন্যূনতম ৩ মাসের নিয়মিত সঞ্চয় ও ১ জন জামিনদার লাগবে।',
      '৩. কোনো সদস্য অগ্রিম কিস্তি দিলে তা পরবর্তী কিস্তিতে স্বয়ংক্রিয়ভাবে সমন্বয় হবে।',
      '৪. সমিতির সকল লেনদেন ডিজিটাল রসিদ ও পাসবইতে লিপিবদ্ধ থাকবে।'
    ],
    tan_somity: [
      '১. প্রতি পর্বে সকল সদস্য নির্ধারিত সময়ে টান সমিতির চাঁদা জমা দেবেন।',
      '২. স্বচ্ছ ডিজিটাল ড্র (লটারি)-এর মাধ্যমে প্রতি পর্বের বিজয়ী নির্বাচিত হবেন।',
      '৩. যিনি একবার টাকা তুলবেন তিনি পরবর্তী ড্র-তে আর অংশ নেবেন না, তবে শেষ পর্ব পর্যন্ত চাঁদা দেবেন।'
    ]
  };

  FS.Launcher = {
    renderAuth: function() {
      var el = document.getElementById('view-auth');
      el.innerHTML =
        '<div style="text-align:center;margin:22px 0 18px;">' +
          '<img src="./icon-192.png" width="78" height="78" style="border-radius:22px;box-shadow:var(--shadow-out);" alt="লোগো" />' +
          '<h1 style="margin:12px 0 3px;font-size:22px;">ফ্রেন্ডস সমবায় সমিতি</h1>' +
          '<div class="muted">নিরাপদ সমবায় সমিতি হিসাব, নীতিমালা ও চ্যাট</div>' +
        '</div>' +
        '<div class="neo-card">' +
          '<div class="seg-tabs">' +
            '<button class="seg-tab active" data-auth-tab="login">লগইন</button>' +
            '<button class="seg-tab" data-auth-tab="register">নতুন অ্যাকাউন্ট</button>' +
            '<button class="seg-tab" data-auth-tab="forgot">PIN ভুলে গেছি</button>' +
          '</div>' +
          '<div id="auth-form-slot"></div>' +
        '</div>';

      function showTab(tab) {
        el.querySelectorAll('[data-auth-tab]').forEach(function(b) {
          b.classList.toggle('active', b.getAttribute('data-auth-tab') === tab);
        });
        var slot = document.getElementById('auth-form-slot');
        if (tab === 'login') {
          slot.innerHTML =
            '<label class="field-lbl">মোবাইল নম্বর</label>' +
            '<input id="au-phone" class="neo-input" type="tel" placeholder="01XXXXXXXXX" />' +
            '<label class="field-lbl">PIN / পাসওয়ার্ড</label>' +
            '<input id="au-pin" class="neo-input" type="password" placeholder="কমপক্ষে ৪ ডিজিট" />' +
            '<button id="btn-do-login" class="btn btn-coral" style="width:100%;margin-top:16px;">লগইন করুন</button>';
          document.getElementById('btn-do-login').onclick = async function() {
            var btn = document.getElementById('btn-do-login');
            btn.disabled = true; btn.textContent = 'যাচাই হচ্ছে...';
            var res = await FS.Auth.login(document.getElementById('au-phone').value, document.getElementById('au-pin').value);
            btn.disabled = false; btn.textContent = 'লগইন করুন';
            if (!res.ok) return FS.UI.toast(res.error || 'লগইন ব্যর্থ হয়েছে');
            FS.UI.toast(res.offline_unlock ? 'অফলাইন PIN আনলক সফল' : 'স্বাগতম, ' + res.user.name);
            FS.App.afterAuth();
          };
        } else if (tab === 'register') {
          slot.innerHTML =
            '<label class="field-lbl">আপনার পূর্ণ নাম</label>' +
            '<input id="rg-name" class="neo-input" placeholder="যেমন: মো. করিম উদ্দিন" />' +
            '<label class="field-lbl">মোবাইল নম্বর</label>' +
            '<input id="rg-phone" class="neo-input" type="tel" placeholder="01XXXXXXXXX" />' +
            '<label class="field-lbl">গোপন PIN / পাসওয়ার্ড (কমপক্ষে ৪ ডিজিট)</label>' +
            '<input id="rg-pin" class="neo-input" type="password" placeholder="****" />' +
            '<label class="field-lbl">রিকভারি উত্তর (PIN হারালে রিসেট করতে লাগবে — যেমন: জন্মস্থান)</label>' +
            '<input id="rg-rec" class="neo-input" placeholder="যেমন: কুমিল্লা" />' +
            '<button id="btn-do-reg" class="btn btn-gold" style="width:100%;margin-top:16px;">নতুন অ্যাকাউন্ট খুলুন</button>';
          document.getElementById('btn-do-reg').onclick = async function() {
            var btn = document.getElementById('btn-do-reg');
            btn.disabled = true; btn.textContent = 'তৈরি হচ্ছে...';
            var res = await FS.Auth.register(
              document.getElementById('rg-name').value,
              document.getElementById('rg-phone').value,
              document.getElementById('rg-pin').value,
              document.getElementById('rg-rec').value
            );
            btn.disabled = false; btn.textContent = 'নতুন অ্যাকাউন্ট খুলুন';
            if (!res.ok) return FS.UI.toast(res.error || 'রেজিস্ট্রেশন ব্যর্থ');
            var extra = res.linked_somities ? ' (' + FS.toBn(res.linked_somities) + 'টি সমিতি অটো যুক্ত!)' : '';
            FS.UI.toast('অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে!' + extra);
            FS.App.afterAuth();
          };
        } else {
          slot.innerHTML =
            '<div class="neo-inset muted" style="margin-bottom:8px;">সাইনআপের সময় দেওয়া রিকভারি উত্তর অথবা আপনার সমিতির এডমিনের দেওয়া ৬-ডিজিট রিসেট কোড দিয়ে নতুন PIN সেট করুন।</div>' +
            '<label class="field-lbl">মোবাইল নম্বর</label>' +
            '<input id="fg-phone" class="neo-input" type="tel" placeholder="01XXXXXXXXX" />' +
            '<label class="field-lbl">রিকভারি উত্তর (অথবা খালি রাখুন)</label>' +
            '<input id="fg-rec" class="neo-input" placeholder="যেমন: কুমিল্লা" />' +
            '<label class="field-lbl">অথবা এডমিন রিসেট কোড (৬ ডিজিট)</label>' +
            '<input id="fg-code" class="neo-input" type="number" placeholder="123456" />' +
            '<label class="field-lbl">নতুন PIN</label>' +
            '<input id="fg-pin" class="neo-input" type="password" placeholder="নতুন PIN দিন" />' +
            '<button id="btn-do-reset" class="btn btn-blue" style="width:100%;margin-top:16px;">PIN রিসেট করুন</button>';
          document.getElementById('btn-do-reset').onclick = async function() {
            var ph = document.getElementById('fg-phone').value;
            var newPin = document.getElementById('fg-pin').value;
            var nh = await FS.Auth.hashPin(ph, newPin);
            var res = await FS.Api.call('reset_pin_confirm', {
              phone: ph,
              recovery_answer: document.getElementById('fg-rec').value,
              reset_code: document.getElementById('fg-code').value,
              new_pin: newPin,
              new_pin_hash: nh
            });
            FS.UI.toast(res.ok ? (res.message || 'রিসেট সফল') : (res.error || 'রিসেট ব্যর্থ'));
            if (res.ok) showTab('login');
          };
        }
      }

      el.querySelectorAll('[data-auth-tab]').forEach(function(b) {
        b.onclick = function() { showTab(b.getAttribute('data-auth-tab')); };
      });
      showTab('login');
    },

    openServerConfigModal: function() {
      var cur = FS.getApiUrl();
      FS.UI.openModal('ক্লাউড সার্ভার সেটআপ (GAS URL)',
        '<div class="muted" style="margin-bottom:10px;">Google Apps Script ডিপ্লয় করা Web App URL দিলে সব সদস্যের সাথে লাইভ সিঙ্ক, ৫০ms Zero-API পিং ও Google Drive ব্যাকআপ চালু হবে। খালি রাখলে ফোনের লোকাল অফলাইন মোডে চলবে।</div>' +
        '<label class="field-lbl">GAS Web App URL</label>' +
        '<input id="cfg-gas-url" class="neo-input" value="' + FS.esc(cur) + '" placeholder="https://script.google.com/macros/s/.../exec" />' +
        '<div id="cfg-test-res" class="muted" style="margin-top:8px;"></div>' +
        '<div class="grid-2" style="margin-top:12px;">' +
          '<button id="btn-test-gas" class="btn btn-blue">সংযোগ টেস্ট</button>' +
          '<button id="btn-save-gas" class="btn btn-coral">সেভ করুন</button>' +
        '</div>' +
        '<div class="grid-2" style="margin-top:10px;">' +
          '<button id="btn-default-gas" class="btn btn-sm btn-green">ডিফল্ট লাইভ সার্ভার</button>' +
          '<button id="btn-clear-gas" class="btn btn-sm">লোকাল অফলাইন মোড</button>' +
        '</div>',
        function() {
          document.getElementById('btn-test-gas').onclick = async function() {
            var out = document.getElementById('cfg-test-res');
            out.textContent = 'সার্ভার চেক করা হচ্ছে...';
            var r = await FS.Api.testCloudUrl(document.getElementById('cfg-gas-url').value);
            out.innerHTML = r.ok
              ? '<span class="badge badge-green">সংযোগ সফল ✓ (DB Configured: ' + (r.configured ? 'হ্যাঁ' : 'না — setupMasterDatabase রান করুন') + ')</span>'
              : '<span class="badge badge-coral">' + FS.esc(r.error || 'ব্যর্থ') + '</span>';
          };
          document.getElementById('btn-save-gas').onclick = function() {
            FS.setApiUrl(document.getElementById('cfg-gas-url').value);
            FS.UI.closeModal();
            FS.UI.toast('সার্ভার কনফিগ সেভ হয়েছে');
            FS.App.route();
          };
          document.getElementById('btn-default-gas').onclick = function() {
            FS.setApiUrl(FS.DEFAULT_API_URL);
            FS.UI.closeModal();
            FS.UI.toast('ডিফল্ট লাইভ সার্ভার সেট হয়েছে');
            FS.App.route();
          };
          document.getElementById('btn-clear-gas').onclick = function() {
            FS.setApiUrl('__LOCAL__');
            FS.UI.closeModal();
            FS.UI.toast('লোকাল অফলাইন মোড চালু');
            FS.App.route();
          };
        }
      );
    },

    openAccountModal: function() {
      var session = FS.Auth.getSession();
      if (!session || !session.user) return;
      FS.UI.openModal('অ্যাকাউন্ট ও নিরাপত্তা',
        '<div class="neo-inset" style="margin-bottom:12px;">' +
          '<div style="font-weight:700;font-size:15px;">' + FS.esc(session.user.name) + '</div>' +
          '<div class="muted">মোবাইল: ' + FS.toBn(session.user.phone) + ' • আইডি: ' + FS.esc(session.user.user_id) + '</div>' +
        '</div>' +
        '<label class="field-lbl">বর্তমান PIN</label><input id="cp-old" type="password" class="neo-input" />' +
        '<label class="field-lbl">নতুন PIN (কমপক্ষে ৪ ডিজিট)</label><input id="cp-new" type="password" class="neo-input" />' +
        '<button id="btn-cp-save" class="btn btn-gold" style="width:100%;margin-top:12px;">PIN পরিবর্তন করুন</button>' +
        '<div class="neo-inset" style="margin-top:12px;">' +
          '<div class="row-between" style="margin-bottom:6px;"><strong>৪-ডিজিট কুইক অ্যাপ লক</strong>' +
            '<span class="badge ' + (FS.AppLock && FS.AppLock.isEnabled() ? 'badge-green' : '') + '">' + (FS.AppLock && FS.AppLock.isEnabled() ? 'চালু ✓' : 'বন্ধ') + '</span></div>' +
          '<div class="row-gap" style="flex-wrap:nowrap;">' +
            '<input id="al-set-pin" type="password" inputmode="numeric" maxlength="4" class="neo-input" placeholder="৪ ডিজিট PIN" />' +
            '<button id="btn-al-save" class="btn btn-sm btn-blue">' + (FS.AppLock && FS.AppLock.isEnabled() ? 'বদলান' : 'চালু') + '</button>' +
            (FS.AppLock && FS.AppLock.isEnabled() ? '<button id="btn-al-off" class="btn btn-sm btn-danger">বন্ধ</button>' : '') +
          '</div>' +
        '</div>' +
        '<button id="btn-acc-out" class="btn btn-danger" style="width:100%;margin-top:12px;">নিরাপদ লগআউট</button>',
        function() {
          document.getElementById('btn-cp-save').onclick = async function() {
            var res = await FS.Auth.changePin(document.getElementById('cp-old').value, document.getElementById('cp-new').value);
            FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
            if (res.ok) FS.UI.closeModal();
          };
          if (document.getElementById('btn-al-save')) {
            document.getElementById('btn-al-save').onclick = async function() {
              var r = await FS.AppLock.enable(document.getElementById('al-set-pin').value);
              FS.UI.toast(r.ok ? '৪-ডিজিট কুইক অ্যাপ লক চালু হয়েছে ✓' : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.Launcher.openAccountModal(); }
            };
          }
          if (document.getElementById('btn-al-off')) {
            document.getElementById('btn-al-off').onclick = function() {
              FS.AppLock.disable();
              FS.UI.toast('অ্যাপ লক বন্ধ করা হয়েছে');
              FS.UI.closeModal();
              FS.Launcher.openAccountModal();
            };
          }
          document.getElementById('btn-acc-out').onclick = function() {
            FS.UI.openModal('লগআউটের আগে সেফটি ব্যাকআপ',
              '<div class="neo-inset" style="margin-bottom:12px;">লগআউট করার আগে আপনার বর্তমান সমিতির ডেটার একটি নিরাপদ ব্যাকআপ ফোনে বা পার্সোনাল ড্রাইভে সেভ করে রাখতে চান?</div>' +
              '<button id="btn-lo-bk" class="btn btn-green" style="width:100%;margin-bottom:8px;">ব্যাকআপ সেভ করে লগআউট করুন ✓</button>' +
              '<button id="btn-lo-now" class="btn btn-danger" style="width:100%;">সরাসরি লগআউট করুন</button>',
              function() {
                document.getElementById('btn-lo-bk').onclick = async function() {
                  var sid = FS.App.activeSomityId || (session.somities && session.somities[0] && session.somities[0].somity_id);
                  if (sid) {
                    var st = FS.Store.getSomityState(session.user.user_id, sid);
                    FS.Sync.saveLocalSnapshot(session.user.user_id, sid, st, 'লগআউট পূর্ববর্তী সেফটি ব্যাকআপ');
                    try { await FS.Api.call('backup_create', { somity_id: sid }); } catch (e) {}
                  }
                  FS.UI.closeModal();
                  await FS.Auth.logout();
                  FS.App.activeSomityId = null;
                  FS.App.route();
                  FS.UI.toast('ব্যাকআপ সংরক্ষণ করে লগআউট সম্পন্ন ✓');
                };
                document.getElementById('btn-lo-now').onclick = async function() {
                  FS.UI.closeModal();
                  await FS.Auth.logout();
                  FS.App.activeSomityId = null;
                  FS.App.route();
                };
              }
            );
          };
        }
      );
    },

    renderLauncher: async function() {
      var session = FS.Auth.getSession();
      if (!session || !session.user) return FS.App.route();
      var el = document.getElementById('view-launcher');

      // Silently refresh membership list, Super Admin status & global app config
      var meRes = await FS.Api.call('me', {});
      if (meRes.ok && Array.isArray(meRes.somities)) {
        session.somities = meRes.somities;
        if (meRes.is_app_admin !== undefined) session.is_app_admin = !!meRes.is_app_admin;
        if (meRes.app_config) session.app_config = meRes.app_config;
        FS.Auth.saveSession(session);
      }

      var isSuperAdmin = FS.Auth.isAppAdmin();
      var appCfg = FS.Auth.getAppConfig();
      var fFlags = appCfg.feature_flags || {};
      var canCreateSomity = isSuperAdmin || fFlags.allow_somity_create !== false;
      var list = session.somities || [];

      var broadcastHtml = appCfg.broadcast_notice
        ? ('<div class="broadcast-strip"><strong>সিস্টেম নোটিশ: </strong>' + FS.esc(appCfg.broadcast_notice) + '</div>')
        : '';

      var apk = appCfg.apk_update || {};
      var hasApkUpdate = apk.latest_version && FS.compareVersions(apk.latest_version, FS.APP_VERSION) > 0;
      var apkHtml = hasApkUpdate ? (
        '<div class="glass-card row-between" style="border-left:4px solid var(--accent-blue);padding:11px 14px;">' +
          '<div><strong>নতুন আপডেট (v' + FS.esc(apk.latest_version) + ')</strong>' +
          '<div class="muted">' + FS.esc(apk.changelog || 'নতুন ফিচার ও বাগ ফিক্স যুক্ত হয়েছে') + '</div></div>' +
          (apk.download_url ? '<button id="btn-apk-dl" class="btn btn-sm btn-blue">আপডেট</button>' : '') +
        '</div>'
      ) : '';

      var superAdminBanner = isSuperAdmin ? (
        '<div class="super-admin-banner row-between">' +
          '<div>' +
            '<span class="badge badge-coral">SUPER ADMIN • স্তর ১</span>' +
            '<div style="font-weight:700;font-size:15px;margin-top:4px;">অ্যাপ কন্ট্রোল সেন্টার</div>' +
            '<div class="muted">ফিচার ফ্ল্যাগ, সব সমিতি/ব্রাঞ্চ, শিট ফিক্সার ও সার্ভার</div>' +
          '</div>' +
          '<button id="btn-open-sa" class="btn btn-sm btn-coral">প্রবেশ →</button>' +
        '</div>'
      ) : '';
      var cardsHtml = list.length ? list.map(function(s) {
        var ico = s.icon_url || './icon-192.png';
        return '<div class="neo-card somity-card-item row-between" data-open-somity="' + FS.esc(s.somity_id) + '">' +
          '<div class="row-gap">' +
            '<img src="' + FS.esc(ico) + '" width="50" height="50" style="border-radius:15px;object-fit:cover;box-shadow:var(--shadow-out-sm);" alt="" />' +
            '<div>' +
              '<div style="font-weight:700;font-size:15.5px;">' + FS.esc(s.name) + '</div>' +
              '<div class="row-gap" style="margin-top:5px;">' +
                '<span class="badge badge-blue">' + FS.esc(FS.ROLE_LABELS[s.role] || s.role) + '</span>' +
                '<span class="badge">কোড: ' + FS.esc(s.invite_code) + '</span>' +
                (s.status === 'pending' ? '<span class="badge badge-coral">অনুমোদন বাকি</span>' : '') +
                (s.status === 'suspended' ? '<span class="badge badge-coral">স্থগিত</span>' : '') +
              '</div>' +
            '</div>' +
          '</div>' +
          '<span style="color:var(--accent);">' + FSIcons.svg('arrowUpRight', 22) + '</span>' +
        '</div>';
      }).join('') : (
        '<div class="glass-card" style="text-align:center;padding:30px 16px;">' +
          '<div style="color:var(--accent);margin-bottom:8px;">' + FSIcons.svg('somity', 38) + '</div>' +
          '<div style="font-size:16px;font-weight:700;margin-bottom:6px;">এখনো কোনো সমিতিতে যুক্ত নন</div>' +
          '<div class="muted">কোনো ডামি ডেটা নেই — উপরের বাটনে ট্যাপ করে মাত্র ১ মিনিটে নিজের সমিতি খুলুন অথবা এডমিনের দেওয়া ইনভাইট কোড দিয়ে যোগ দিন।</div>' +
        '</div>'
      );

      el.innerHTML =
        '<div class="row-between" style="margin-bottom:14px;">' +
          '<div>' +
            '<h2 style="margin:0;font-size:20px;">' + FS.esc(session.user.name) + '</h2>' +
            '<div class="muted">' + FS.toBn(session.user.phone) + ' • v' + FS.toBn(FS.APP_VERSION) + '</div>' +
          '</div>' +
          '<div class="row-gap">' +
            '<button id="btn-ln-theme" class="btn btn-icon" title="থিম">' + FSIcons.svg(FS.getTheme() === 'dark-glass' ? 'sun' : 'moon', 18) + '</button>' +
            '<button id="btn-ln-acc" class="btn btn-icon" title="অ্যাকাউন্ট">' + FSIcons.svg('settings', 18) + '</button>' +
          '</div>' +
        '</div>' +
        broadcastHtml +
        apkHtml +
        superAdminBanner +
        '<div class="grid-2" style="margin-bottom:16px;">' +
          (canCreateSomity ? '<button id="btn-create-somity" class="btn btn-coral">' + FSIcons.svg('plus', 18) + ' নতুন সমিতি খুলুন</button>' : '') +
          '<button id="btn-join-code" class="btn btn-gold" ' + (canCreateSomity ? '' : 'style="grid-column:span 2;"') + '>' + FSIcons.svg('key', 18) + ' কোড দিয়ে যোগ দিন</button>' +
        '</div>' +
        '<div class="row-between" style="margin:8px 0 10px;">' +
          '<span style="font-weight:700;color:var(--text-sub);">আমার সমিতিসমূহ (' + FS.toBn(list.length) + ')</span>' +
          '<button id="btn-ln-refresh" class="btn btn-sm">' + FSIcons.svg('sync', 14) + ' রিফ্রেশ</button>' +
        '</div>' +
        cardsHtml;

      el.querySelectorAll('[data-open-somity]').forEach(function(c) {
        c.onclick = function() { FS.App.openSomity(c.getAttribute('data-open-somity')); };
      });
      if (document.getElementById('btn-create-somity')) document.getElementById('btn-create-somity').onclick = FS.Launcher.openCreateWizard;
      if (document.getElementById('btn-open-sa')) document.getElementById('btn-open-sa').onclick = function() { FS.App.openAppAdmin(); };
      if (FS.Updater) FS.Updater.checkAndEnforce(apk);
      if (document.getElementById('btn-apk-dl')) document.getElementById('btn-apk-dl').onclick = function() {
        if (FS.Updater) FS.Updater.openOptionalUpdateModal(apk);
        else if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(apk.download_url);
        else window.open(apk.download_url, '_blank');
      };
      document.getElementById('btn-join-code').onclick = FS.Launcher.openJoinModal;
      document.getElementById('btn-ln-acc').onclick = FS.Launcher.openAccountModal;
      document.getElementById('btn-ln-refresh').onclick = function() { FS.UI.toast('আপডেট হচ্ছে...'); FS.Launcher.renderLauncher(); };
      document.getElementById('btn-ln-theme').onclick = function() {
        FS.setTheme(FS.getTheme() === 'dark-glass' ? 'neoglass-light' : 'dark-glass');
        FS.Launcher.renderLauncher();
      };
    },

    // Full 3-Step Interactive Somity Creation Wizard
    openCreateWizard: function() {
      var step = 1;
      var draft = {
        name: '',
        somity_type: 'monthly_savings',
        icon_data_url: '',
        start_month: FS.curPeriod(),
        initial_deposit_per_share: 0,
        installment_amount: 500,
        due_day: 10,
        late_fine: 50,
        max_loan_multiplier: 3,
        modules: { tan_somity: false, dps_fdr: false, officer_mode: false, office_finance: true },
        clauses_text: POLICY_PRESETS.monthly_savings.join('\n')
      };

      function renderWizardBody(root) {
        var stepsBar =
          '<div class="wizard-steps">' +
            '<div class="wizard-step ' + (step === 1 ? 'active' : 'done') + '">১. পরিচিতি ও আইকন</div>' +
            '<div class="wizard-step ' + (step === 2 ? 'active' : (step > 2 ? 'done' : '')) + '">২. নিয়ম ও মডিউল</div>' +
            '<div class="wizard-step ' + (step === 3 ? 'active' : '') + '">৩. নীতিমালা ও চালু</div>' +
          '</div>';

        if (step === 1) {
          root.innerHTML = stepsBar +
            '<label class="field-lbl">সমিতির নাম *</label>' +
            '<input id="cw-name" class="neo-input" value="' + FS.esc(draft.name) + '" placeholder="যেমন: ফ্রেন্ডস সমবায় সমিতি" />' +
            '<label class="field-lbl">সমিতির ধরন</label>' +
            '<select id="cw-type" class="neo-select">' +
              ['monthly_savings', 'weekly_loan', 'tan_somity'].map(function(k) {
                return '<option value="' + k + '" ' + (draft.somity_type === k ? 'selected' : '') + '>' + FS.SOMITY_TYPE_LABELS[k] + '</option>';
              }).join('') +
            '</select>' +
            '<label class="field-lbl">সমিতির আইকন / লোগো (ঐচ্ছিক, অটো <= ৫০KB কমপ্রেস হবে)</label>' +
            '<div class="icon-preview-box">' +
              '<img id="cw-icon-prev" class="icon-preview-img" src="' + FS.esc(draft.icon_data_url || './icon-192.png') + '" alt="প্রিভিউ" />' +
              '<input id="cw-icon" type="file" accept="image/*" class="neo-input" style="flex:1;" />' +
            '</div>' +
            '<button id="cw-next-1" class="btn btn-coral" style="width:100%;margin-top:16px;">পরবর্তী ধাপ (নিয়ম ও মডিউল) →</button>';

          document.getElementById('cw-type').onchange = function(e) {
            draft.somity_type = e.target.value;
            draft.clauses_text = (POLICY_PRESETS[draft.somity_type] || POLICY_PRESETS.monthly_savings).join('\n');
            if (draft.somity_type === 'tan_somity') draft.modules.tan_somity = true;
          };
          document.getElementById('cw-icon').onchange = async function(e) {
            var f = e.target.files && e.target.files[0];
            if (!f) return;
            draft.icon_data_url = await FS.UI.compressImageFile(f, 200);
            document.getElementById('cw-icon-prev').src = draft.icon_data_url;
            FS.UI.toast('আইকন কমপ্রেস ও প্রস্তুত');
          };
          document.getElementById('cw-next-1').onclick = function() {
            var nm = document.getElementById('cw-name').value.trim();
            if (nm.length < 2) return FS.UI.toast('সমিতির নাম কমপক্ষে ২ অক্ষরের দিন');
            draft.name = nm;
            draft.somity_type = document.getElementById('cw-type').value;
            step = 2;
            renderWizardBody(root);
          };
        } else if (step === 2) {
          var modList = [
            ['tan_somity', 'টান সমিতি (স্বচ্ছ ডিজিটাল লটারি/ড্র)'],
            ['dps_fdr', 'DPS ও FDR (মেয়াদি ও স্থায়ী আমানত)'],
            ['officer_mode', 'Officer / মাঠকর্মী আদায় ও হ্যান্ডওভার'],
            ['office_finance', 'সমিতির নিজস্ব অফিস আয়-ব্যয়']
          ];
          root.innerHTML = stepsBar +
            '<div class="grid-2">' +
              '<div><label class="field-lbl">সমিতির শুরুর মাস-বছর *</label><input id="cw-start-mo" type="month" class="neo-input" value="' + FS.esc(draft.start_month) + '" /></div>' +
              '<div><label class="field-lbl">প্রাথমিক জমা / শেয়ার (৳)</label><input id="cw-init-dep" type="number" class="neo-input" value="' + draft.initial_deposit_per_share + '" placeholder="না থাকলে ০" /></div>' +
            '</div>' +
            '<div class="grid-2">' +
              '<div><label class="field-lbl">প্রতি শেয়ার কিস্তি (৳)</label><input id="cw-amt" type="number" class="neo-input" value="' + draft.installment_amount + '" /></div>' +
              '<div><label class="field-lbl">শেষ তারিখ (১–২৮)</label><input id="cw-due" type="number" class="neo-input" value="' + draft.due_day + '" /></div>' +
            '</div>' +
            '<div class="grid-2">' +
              '<div><label class="field-lbl">বিলম্ব জরিমানা (৳)</label><input id="cw-fine" type="number" class="neo-input" value="' + draft.late_fine + '" /></div>' +
              '<div><label class="field-lbl">সর্বোচ্চ ঋণ (সঞ্চয়ের কত গুণ)</label><input id="cw-loanx" type="number" class="neo-input" value="' + draft.max_loan_multiplier + '" /></div>' +
            '</div>' +
            '<label class="field-lbl">ঐচ্ছিক মডিউল (সমিতির ধরন অনুযায়ী অন/অফ)</label>' +
            '<div class="neo-inset" style="display:flex;flex-direction:column;gap:10px;">' +
              modList.map(function(m) {
                return '<div class="row-between"><span>' + m[1] + '</span>' +
                  '<button type="button" class="neo-switch ' + (draft.modules[m[0]] ? 'on' : '') + '" data-cw-mod="' + m[0] + '"><span class="thumb"></span></button></div>';
              }).join('') +
            '</div>' +
            '<div class="grid-2" style="margin-top:16px;">' +
              '<button id="cw-back-2" class="btn">← পেছনে</button>' +
              '<button id="cw-next-2" class="btn btn-coral">পরবর্তী (নীতিমালা) →</button>' +
            '</div>';

          root.querySelectorAll('[data-cw-mod]').forEach(function(b) {
            b.onclick = function() {
              var k = b.getAttribute('data-cw-mod');
              draft.modules[k] = !draft.modules[k];
              b.classList.toggle('on', draft.modules[k]);
            };
          });
          document.getElementById('cw-back-2').onclick = function() { saveStep2(); step = 1; renderWizardBody(root); };
          document.getElementById('cw-next-2').onclick = function() { saveStep2(); step = 3; renderWizardBody(root); };

          function saveStep2() {
            draft.start_month = FS.normalizePeriod(document.getElementById('cw-start-mo').value || FS.curPeriod());
            draft.initial_deposit_per_share = Math.max(0, Number(document.getElementById('cw-init-dep').value || 0));
            draft.installment_amount = Math.max(10, Number(document.getElementById('cw-amt').value || 500));
            draft.due_day = Math.max(1, Math.min(28, Number(document.getElementById('cw-due').value || 10)));
            draft.late_fine = Math.max(0, Number(document.getElementById('cw-fine').value || 50));
            draft.max_loan_multiplier = Math.max(1, Number(document.getElementById('cw-loanx').value || 3));
          }
        } else {
          root.innerHTML = stepsBar +
            '<div class="neo-inset" style="margin-bottom:10px;">' +
              '<strong>' + FS.esc(draft.name) + '</strong> • ' + FS.esc(FS.SOMITY_TYPE_LABELS[draft.somity_type] || '') +
              '<div class="muted">শুরুর মাস: ' + FS.toBn(draft.start_month) + ' • প্রাথমিক জমা: ' + FS.taka(draft.initial_deposit_per_share) + ' • কিস্তি: ' + FS.taka(draft.installment_amount) + ' • শেষ তারিখ: ' + FS.toBn(draft.due_day) + '</div>' +
            '</div>' +
            '<label class="field-lbl">প্রাথমিক নীতিমালা (প্রতি লাইনে একটি ধারা — পরে এডিট করা যাবে)</label>' +
            '<textarea id="cw-clauses" class="neo-textarea" rows="6">' + FS.esc(draft.clauses_text) + '</textarea>' +
            '<div class="grid-2" style="margin-top:16px;">' +
              '<button id="cw-back-3" class="btn">← পেছনে</button>' +
              '<button id="cw-submit" class="btn btn-green">' + FSIcons.svg('check', 16) + ' সমিতি চালু করুন</button>' +
            '</div>';

          document.getElementById('cw-back-3').onclick = function() {
            draft.clauses_text = document.getElementById('cw-clauses').value;
            step = 2; renderWizardBody(root);
          };
          document.getElementById('cw-submit').onclick = async function() {
            var btn = document.getElementById('cw-submit');
            btn.disabled = true; btn.textContent = 'তৈরি হচ্ছে...';
            draft.clauses_text = document.getElementById('cw-clauses').value;
            var clauses = draft.clauses_text.split('\n').map(function(x) { return x.trim(); }).filter(Boolean);
            var res = await FS.Api.call('somity_create', {
              name: draft.name,
              somity_type: draft.somity_type,
              start_month: draft.start_month,
              initial_deposit_per_share: draft.initial_deposit_per_share,
              installment_amount: draft.installment_amount,
              due_day: draft.due_day,
              late_fine: draft.late_fine,
              max_loan_multiplier: draft.max_loan_multiplier,
              icon_data_url: draft.icon_data_url,
              modules: draft.modules,
              clauses_bn: clauses
            });
            btn.disabled = false; btn.textContent = 'সমিতি চালু করুন';
            if (!res.ok) return FS.UI.toast(res.error || 'সমিতি তৈরি করতে ব্যর্থ');
            var s = FS.Auth.getSession();
            s.somities = res.somities || s.somities;
            FS.Auth.saveSession(s);
            FS.UI.closeModal();
            FS.UI.toast('সমিতি চালু হয়েছে! ইনভাইট কোড: ' + res.somity.invite_code);
            FS.App.openSomity(res.somity.somity_id);
          };
        }
      }

      FS.UI.openModal('নতুন সমিতি তৈরি করুন', '<div id="cw-wizard-root"></div>', function() {
        renderWizardBody(document.getElementById('cw-wizard-root'));
      });
    },

    openJoinModal: function() {
      FS.UI.openModal('ইনভাইট কোড দিয়ে যোগ দিন',
        '<div class="muted" style="margin-bottom:8px;">সমিতির এডমিনের কাছ থেকে পাওয়া ইনভাইট কোডটি এখানে লিখুন।</div>' +
        '<label class="field-lbl">ইনভাইট কোড (যেমন: FS-4920)</label>' +
        '<input id="jn-code" class="neo-input" placeholder="FS-XXXX" style="text-transform:uppercase;font-weight:700;letter-spacing:1px;" />' +
        '<label class="field-lbl">পরিচিতি নোট (ঐচ্ছিক)</label>' +
        '<input id="jn-note" class="neo-input" placeholder="যেমন: ৩ নং ওয়ার্ড, রেফারেন্স করিম ভাই" />' +
        '<button id="btn-jn-send" class="btn btn-gold" style="width:100%;margin-top:16px;">যোগদানের আবেদন পাঠান</button>',
        function() {
          document.getElementById('btn-jn-send').onclick = async function() {
            var code = document.getElementById('jn-code').value.trim();
            if (!code) return FS.UI.toast('ইনভাইট কোড দিন');
            var res = await FS.Api.call('somity_join_code', {
              invite_code: code,
              note: document.getElementById('jn-note').value
            });
            FS.UI.toast(res.ok ? res.message : (res.error || 'আবেদন ব্যর্থ'));
            if (res.ok) FS.UI.closeModal();
          };
        }
      );
    },

    openQuickSwitcherModal: function() {
      var session = FS.Auth.getSession();
      var list = (session && session.somities) || [];
      FS.UI.openModal('সমিতি সুইচ করুন',
        list.map(function(s) {
          var isCur = FS.App.activeSomityId === s.somity_id;
          return '<div class="neo-inset row-between" style="margin-bottom:8px;cursor:pointer;' + (isCur ? 'border:1.5px solid var(--accent);' : '') + '" data-sw-id="' + FS.esc(s.somity_id) + '">' +
            '<div class="row-gap">' +
              '<img src="' + FS.esc(s.icon_url || './icon-192.png') + '" width="34" height="34" style="border-radius:10px;object-fit:cover;" />' +
              '<div><strong>' + FS.esc(s.name) + '</strong><div class="muted">' + FS.esc(FS.ROLE_LABELS[s.role] || s.role) + '</div></div>' +
            '</div>' +
            (isCur ? '<span class="badge badge-coral">সক্রিয়</span>' : '<span class="badge">খুলুন</span>') +
          '</div>';
        }).join('') +
        '<button id="btn-sw-home" class="btn btn-gold" style="width:100%;margin-top:10px;">সব সমিতি ও লঞ্চারে ফিরুন</button>',
        function(root) {
          root.querySelectorAll('[data-sw-id]').forEach(function(item) {
            item.onclick = function() {
              FS.UI.closeModal();
              FS.App.openSomity(item.getAttribute('data-sw-id'));
            };
          });
          document.getElementById('btn-sw-home').onclick = function() {
            FS.UI.closeModal();
            FS.App.activeSomityId = null;
            FS.App.route();
          };
        }
      );
    }
  };
})(window);


/* === MODULE: modules/app-admin/index.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var activeTab = 'overview';
  var somityFilter = 'all';
  var somityQuery = '';
  var cachedOverview = null;

  FS.AppAdmin = {
    render: async function(container) {
      if (!FS.Auth.isAppAdmin()) {
        FS.App.exitAppAdmin();
        return;
      }

      container.innerHTML =
        '<div class="row-between" style="margin-bottom:12px;">' +
          '<div>' +
            '<span class="badge badge-coral">SUPER ADMIN • স্তর ১</span>' +
            '<h2 style="margin:4px 0 0;font-size:19px;">অ্যাপ কন্ট্রোল সেন্টার</h2>' +
          '</div>' +
          '<button id="btn-sa-back" class="btn btn-sm">← লঞ্চার</button>' +
        '</div>' +
        '<div class="seg-tabs">' +
          '<button class="seg-tab ' + (activeTab === 'overview' ? 'active' : '') + '" data-sat="overview">ফ্ল্যাগ</button>' +
          '<button class="seg-tab ' + (activeTab === 'branches' ? 'active' : '') + '" data-sat="branches">সমিতি</button>' +
          '<button class="seg-tab ' + (activeTab === 'handovers' ? 'active' : '') + '" data-sat="handovers" id="sa-tab-ho">হ্যান্ডওভার</button>' +
          '<button class="seg-tab ' + (activeTab === 'broadcast' ? 'active' : '') + '" data-sat="broadcast">নোটিশ/APK</button>' +
          '<button class="seg-tab ' + (activeTab === 'system' ? 'active' : '') + '" data-sat="system">সার্ভার</button>' +
        '</div>' +
        '<div id="sa-slot"><div class="neo-card muted-center">ডেটা লোড হচ্ছে...</div></div>';

      document.getElementById('btn-sa-back').onclick = function() { FS.App.exitAppAdmin(); };
      container.querySelectorAll('[data-sat]').forEach(function(b) {
        b.onclick = function() {
          activeTab = b.getAttribute('data-sat');
          FS.AppAdmin.render(container);
        };
      });

      var res = await FS.Api.call('admin_overview', {});
      if (!res.ok) {
        document.getElementById('sa-slot').innerHTML = '<div class="neo-card muted-center">' + FS.esc(res.error || 'লোড ব্যর্থ') + '</div>';
        return;
      }
      cachedOverview = res;
      var s = FS.Auth.getSession();
      if (s && res.app_config) { s.app_config = res.app_config; FS.Auth.saveSession(s); }

      var pHo = (res.stats && res.stats.pending_handovers) || 0;
      var hoTabEl = document.getElementById('sa-tab-ho');
      if (hoTabEl && pHo > 0) hoTabEl.textContent = 'হ্যান্ডওভার (' + FS.toBn(pHo) + ')';

      var slot = document.getElementById('sa-slot');
      if (activeTab === 'overview') renderOverviewFlags(slot, res);
      else if (activeTab === 'branches') renderBranches(slot, res);
      else if (activeTab === 'handovers') renderHandoversTab(slot, res);
      else if (activeTab === 'broadcast') renderBroadcastApk(slot, res);
      else renderSystemTools(slot, res);
    }
  };

  function renderOverviewFlags(slot, data) {
    var st = data.stats || {};
    var flags = Object.assign({
      allow_somity_create: true,
      require_somity_approval: false,
      enable_chat: true,
      enable_tan_somity: true,
      enable_dps_fdr: true,
      enable_officer_mode: true,
      enable_investments: true,
      maintenance_mode: false
    }, (data.app_config && data.app_config.feature_flags) || {});

    var flagRows = [
      ['allow_somity_create', 'নতুন সমিতি তৈরি চালু (Public Create)'],
      ['require_somity_approval', 'নতুন সমিতিতে Super Admin অনুমোদন লাগবে'],
      ['enable_chat', 'সমিতি চ্যাট ও ভোটিং মডিউল'],
      ['enable_tan_somity', 'টান সমিতি (ড্র) মডিউল'],
      ['enable_dps_fdr', 'DPS ও FDR মডিউল'],
      ['enable_officer_mode', 'মাঠকর্মী (Officer) হ্যান্ডওভার মডিউল'],
      ['enable_investments', 'বিনিয়োগ ও জমি মডিউল (আসন্ন ধাপ ৩)'],
      ['maintenance_mode', 'মেইনটেন্যান্স মোড (সতর্কতা ব্যানার)']
    ];

    slot.innerHTML =
      '<div class="grid-2" style="margin-bottom:12px;">' +
        '<div class="neo-card" style="margin-bottom:0;padding:12px;"><div class="muted">মোট নিবন্ধিত ইউজার</div><strong style="font-size:20px;color:var(--accent-blue);">' + FS.toBn(st.total_users || 0) + ' জন</strong></div>' +
        '<div class="neo-card" style="margin-bottom:0;padding:12px;"><div class="muted">মোট সমিতি / ব্রাঞ্চ</div><strong style="font-size:20px;color:var(--accent-green);">' + FS.toBn(st.total_somities || 0) + ' টি</strong></div>' +
        '<div class="neo-card" style="margin-bottom:0;padding:12px;"><div class="muted">সক্রিয় সমিতি</div><strong style="font-size:18px;">' + FS.toBn(st.active_somities || 0) + ' টি</strong></div>' +
        '<div class="neo-card" style="margin-bottom:0;padding:12px;"><div class="muted">পেন্ডিং / স্থগিত</div><strong style="font-size:18px;color:var(--accent);">' + FS.toBn((st.pending_somities || 0) + (st.suspended_somities || 0)) + ' টি</strong></div>' +
      '</div>' +
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">গ্লোবাল ফিচার কন্ট্রোল (Kill-Switch)</h3>' +
        '<div class="muted" style="margin-bottom:10px;">এখান থেকে যেকোনো ফিচার পুরো অ্যাপের জন্য চালু বা বন্ধ করতে পারবেন।</div>' +
        '<div class="neo-inset" id="sa-flags-box"></div>' +
        '<button id="btn-sa-save-flags" class="btn btn-coral" style="width:100%;margin-top:14px;">ফিচার ফ্ল্যাগ সেভ করুন</button>' +
      '</div>';

    function drawFlags() {
      document.getElementById('sa-flags-box').innerHTML = flagRows.map(function(row) {
        return '<div class="perm-row">' +
          '<span>' + row[1] + '</span>' +
          '<button type="button" class="neo-switch ' + (flags[row[0]] ? 'on' : '') + '" data-sa-fl="' + row[0] + '"><span class="thumb"></span></button>' +
        '</div>';
      }).join('');
      slot.querySelectorAll('[data-sa-fl]').forEach(function(b) {
        b.onclick = function() {
          var k = b.getAttribute('data-sa-fl');
          flags[k] = !flags[k];
          drawFlags();
        };
      });
    }
    drawFlags();

    document.getElementById('btn-sa-save-flags').onclick = async function() {
      var res = await FS.Api.call('admin_update_config', { app_config: { feature_flags: flags } });
      FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
    };
  }

  function renderBranches(slot, data) {
    var all = data.somities || [];
    slot.innerHTML =
      '<input id="sa-br-q" class="neo-input" value="' + FS.esc(somityQuery) + '" placeholder="সমিতির নাম, কোড বা মালিকের নম্বর খুঁজুন..." style="margin-bottom:10px;" />' +
      '<div class="chip-bar">' +
        [['all', 'সব (' + FS.toBn(all.length) + ')'], ['active', 'সক্রিয়'], ['pending', 'পেন্ডিং'], ['suspended', 'স্থগিত']].map(function(c) {
          return '<button class="chip-btn ' + (somityFilter === c[0] ? 'active' : '') + '" data-sbf="' + c[0] + '">' + c[1] + '</button>';
        }).join('') +
      '</div>' +
      '<div id="sa-br-list"></div>';

    function draw() {
      var q = somityQuery.toLowerCase();
      var list = all.filter(function(s) {
        if (somityFilter !== 'all' && s.status !== somityFilter) return false;
        if (!q) return true;
        return String(s.name || '').toLowerCase().indexOf(q) !== -1 ||
               String(s.invite_code || '').toLowerCase().indexOf(q) !== -1 ||
               String(s.owner_label || '').toLowerCase().indexOf(q) !== -1;
      });
      var box = document.getElementById('sa-br-list');
      if (!list.length) {
        box.innerHTML = '<div class="glass-card muted-center">কোনো সমিতি পাওয়া যায়নি।</div>';
        return;
      }
      box.innerHTML = list.map(function(s) {
        var stBadge = s.status === 'active'
          ? '<span class="badge badge-green">সক্রিয়</span>'
          : (s.status === 'pending' ? '<span class="badge badge-blue">পেন্ডিং</span>' : '<span class="badge badge-coral">স্থগিত</span>');
        return '<div class="neo-card">' +
          '<div class="row-between" style="align-items:flex-start;">' +
            '<div>' +
              '<div style="font-weight:700;font-size:15px;">' + FS.esc(s.name) + '</div>' +
              '<div class="muted">কোড: <strong>' + FS.esc(s.invite_code) + '</strong> • সদস্য: ' + FS.toBn(s.member_count) + ' জন</div>' +
              '<div class="muted">মালিক: ' + FS.esc(s.owner_label) + '</div>' +
            '</div>' +
            stBadge +
          '</div>' +
          '<div class="row-gap" style="margin-top:10px;justify-content:flex-end;">' +
            (s.status !== 'active' ? '<button class="btn btn-sm btn-green" data-sa-st="' + FS.esc(s.somity_id) + '" data-next="active">চালু / অ্যাপ্রুভ</button>' : '') +
            (s.status === 'active' ? '<button class="btn btn-sm btn-danger" data-sa-st="' + FS.esc(s.somity_id) + '" data-next="suspended">স্থগিত করুন</button>' : '') +
            '<button class="btn btn-sm btn-blue" data-sa-rb="' + FS.esc(s.somity_id) + '">শিট বিল্ড</button>' +
            '<button class="btn btn-sm btn-gold" data-sa-bk="' + FS.esc(s.somity_id) + '">ব্যাকআপ</button>' +
          '</div>' +
        '</div>';
      }).join('');

      box.querySelectorAll('[data-sa-st]').forEach(function(b) {
        b.onclick = async function() {
          var res = await FS.Api.call('admin_set_somity_status', { somity_id: b.getAttribute('data-sa-st'), status: b.getAttribute('data-next') });
          FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
          if (res.ok) FS.AppAdmin.render(document.getElementById('view-app-admin'));
        };
      });
      box.querySelectorAll('[data-sa-rb]').forEach(function(b) {
        b.onclick = async function() {
          FS.UI.toast('সদস্যদের শিট ও ফর্মুলা তৈরি হচ্ছে...');
          var res = await FS.Api.call('sheet_rebuild', { somity_id: b.getAttribute('data-sa-rb') });
          FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
        };
      });
      box.querySelectorAll('[data-sa-bk]').forEach(function(b) {
        b.onclick = async function() {
          FS.UI.toast('সমিতি ব্যাকআপ তৈরি হচ্ছে...');
          var res = await FS.Api.call('admin_global_backup', { somity_id: b.getAttribute('data-sa-bk') });
          FS.UI.toast(res.ok ? ('ব্যাকআপ সম্পন্ন: ' + (res.file_name || 'OK')) : (res.error || 'ব্যর্থ'));
        };
      });
    }

    draw();
    document.getElementById('sa-br-q').oninput = function(e) { somityQuery = e.target.value; draw(); };
    slot.querySelectorAll('[data-sbf]').forEach(function(b) {
      b.onclick = function() {
        somityFilter = b.getAttribute('data-sbf');
        slot.querySelectorAll('[data-sbf]').forEach(function(x) { x.classList.toggle('active', x === b); });
        draw();
      };
    });
  }

  function renderBroadcastApk(slot, data) {
    var cfg = data.app_config || {};
    var apk = cfg.apk_update || {};

    slot.innerHTML =
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">গ্লোবাল সিস্টেম ব্রডকাস্ট নোটিশ</h3>' +
        '<div class="muted" style="margin-bottom:8px;">খালি রাখলে কোনো ব্যানার দেখাবে না; লেখা দিলে সব ইউজারের অ্যাপে দেখাবে।</div>' +
        '<textarea id="sa-bcast" class="neo-textarea" rows="3" placeholder="যেমন: আজ রাত ১২টায় সার্ভার আপডেট চলবে...">' + FS.esc(cfg.broadcast_notice || '') + '</textarea>' +
        '<button id="btn-sa-bcast" class="btn btn-gold" style="width:100%;margin-top:10px;">ব্রডকাস্ট আপডেট করুন</button>' +
      '</div>' +
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">ইন-অ্যাপ APK আপডেট কন্ট্রোল</h3>' +
        '<div class="neo-inset muted" style="margin-bottom:8px;font-size:12px;">GitHub Actions থেকে <strong>public</strong> বিল্ড দিলেই নতুন APK অটো Drive-এ আপলোড হয়ে নিচের ভার্সন ও লিংক নিজে থেকেই আপডেট হয়ে যাবে। চাইলে এখান থেকেও Optional / Mandatory বদলাতে পারবেন।</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">সর্বশেষ ভার্সন</label><input id="sa-apk-ver" class="neo-input" value="' + FS.esc(apk.latest_version || FS.APP_VERSION) + '" placeholder="1.1.0" /></div>' +
          '<div><label class="field-lbl">আপডেট ধরন</label><select id="sa-apk-mode" class="neo-select"><option value="optional" ' + (apk.update_mode !== 'mandatory' ? 'selected' : '') + '>Optional</option><option value="mandatory" ' + (apk.update_mode === 'mandatory' ? 'selected' : '') + '>Mandatory</option></select></div>' +
        '</div>' +
        '<label class="field-lbl">APK ডাউনলোড লিংক (Drive / GitHub)</label>' +
        '<input id="sa-apk-url" class="neo-input" value="' + FS.esc(apk.download_url || '') + '" placeholder="https://..." />' +
        '<label class="field-lbl">নতুন কী যুক্ত হলো (Changelog)</label>' +
        '<textarea id="sa-apk-log" class="neo-textarea" rows="2">' + FS.esc(apk.changelog || '') + '</textarea>' +
        '<button id="btn-sa-apk" class="btn btn-coral" style="width:100%;margin-top:12px;">APK আপডেট সেভ করুন</button>' +
      '</div>';

    document.getElementById('btn-sa-bcast').onclick = async function() {
      var res = await FS.Api.call('admin_update_config', { app_config: { broadcast_notice: document.getElementById('sa-bcast').value.trim() } });
      FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
    };
    document.getElementById('btn-sa-apk').onclick = async function() {
      var res = await FS.Api.call('admin_update_config', {
        app_config: {
          apk_update: {
            latest_version: document.getElementById('sa-apk-ver').value.trim() || FS.APP_VERSION,
            update_mode: document.getElementById('sa-apk-mode').value,
            download_url: document.getElementById('sa-apk-url').value.trim(),
            changelog: document.getElementById('sa-apk-log').value.trim()
          }
        }
      });
      FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
    };
  }

  function renderSystemTools(slot, data) {
    var curUrl = FS.getApiUrl();
    slot.innerHTML =
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 6px;">১-ক্লিক শিট ফিক্সার ও মাস্টার ব্যাকআপ</h3>' +
        '<div class="muted" style="margin-bottom:12px;">Google Sheets-এ পিরিয়ড তারিখ হয়ে গেলে, সদস্য নম্বর #1 হয়ে গেলে বা নতুন কলাম মিসিং থাকলে ১-ক্লিকে সব সমিতির শিট রিপেয়ার হবে।</div>' +
        '<div class="grid-2">' +
          '<button id="btn-sa-fixer" class="btn btn-blue">' + FSIcons.svg('sparkles', 15) + ' ১-ক্লিক শিট ফিক্সার</button>' +
          '<button id="btn-sa-mbk" class="btn btn-green">' + FSIcons.svg('upload', 15) + ' মাস্টার ব্যাকআপ</button>' +
        '</div>' +
        '<div id="sa-tool-out" class="muted" style="margin-top:10px;"></div>' +
      '</div>' +
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 6px;">ইন্টারনাল সার্ভার ও স্যান্ডবক্স কনফিগ</h3>' +
        '<div class="muted" style="margin-bottom:8px;">এই সেটিংস শুধু Super Admin দেখতে পারবেন; পাবলিক লগইন পেজে কখনো দেখাবে না।</div>' +
        '<label class="field-lbl">ক্লাউড সার্ভার URL (GAS Web App)</label>' +
        '<input id="sa-gas-url" class="neo-input" value="' + FS.esc(curUrl) + '" placeholder="https://script.google.com/macros/s/.../exec" />' +
        '<div id="sa-gas-res" class="muted" style="margin-top:8px;"></div>' +
        '<div class="grid-2" style="margin-top:10px;">' +
          '<button id="btn-sa-test" class="btn btn-blue">সংযোগ টেস্ট</button>' +
          '<button id="btn-sa-save-url" class="btn btn-coral">সেভ করুন</button>' +
        '</div>' +
        '<div class="grid-2" style="margin-top:8px;">' +
          '<button id="btn-sa-def-url" class="btn btn-sm btn-green">ডিফল্ট লাইভ সার্ভার</button>' +
          '<button id="btn-sa-loc-url" class="btn btn-sm">লোকাল টেস্ট মোড</button>' +
        '</div>' +
      '</div>';

    document.getElementById('btn-sa-fixer').onclick = async function() {
      var out = document.getElementById('sa-tool-out');
      out.textContent = 'সব সমিতির শিট স্ক্যান ও ফিক্স করা হচ্ছে...';
      var r = await FS.Api.call('admin_sheet_fixer', {});
      out.innerHTML = r.ok
        ? '<span class="badge badge-green">' + FS.esc(r.message) + ' (পিরিয়ড ফিক্স: ' + FS.toBn(r.fixed_ledger_periods || 0) + ')</span>'
        : '<span class="badge badge-coral">' + FS.esc(r.error || 'ব্যর্থ') + '</span>';
    };
    document.getElementById('btn-sa-mbk').onclick = async function() {
      var out = document.getElementById('sa-tool-out');
      out.textContent = 'মাস্টার ডাটাবেস ব্যাকআপ তৈরি হচ্ছে...';
      var r = await FS.Api.call('admin_global_backup', {});
      out.innerHTML = r.ok
        ? '<span class="badge badge-green">' + FS.esc(r.message) + '</span>'
        : '<span class="badge badge-coral">' + FS.esc(r.error || 'ব্যর্থ') + '</span>';
    };
    document.getElementById('btn-sa-test').onclick = async function() {
      var out = document.getElementById('sa-gas-res');
      out.textContent = 'টেস্ট হচ্ছে...';
      var r = await FS.Api.testCloudUrl(document.getElementById('sa-gas-url').value);
      out.innerHTML = r.ok
        ? '<span class="badge badge-green">সংযোগ সফল ✓ (v' + FS.esc(r.version || '') + ', DB: ' + (r.configured ? 'OK' : 'Setup Needed') + ')</span>'
        : '<span class="badge badge-coral">' + FS.esc(r.error || 'ব্যর্থ') + '</span>';
    };
    document.getElementById('btn-sa-save-url').onclick = function() {
      FS.setApiUrl(document.getElementById('sa-gas-url').value);
      FS.UI.toast('সার্ভার URL আপডেট হয়েছে ✓');
    };
    document.getElementById('btn-sa-def-url').onclick = function() {
      FS.setApiUrl(FS.DEFAULT_API_URL);
      document.getElementById('sa-gas-url').value = FS.DEFAULT_API_URL;
      FS.UI.toast('ডিফল্ট লাইভ সার্ভার চালু ✓');
    };
    document.getElementById('btn-sa-loc-url').onclick = function() {
      FS.setApiUrl('__LOCAL__');
      document.getElementById('sa-gas-url').value = '';
      FS.UI.toast('লোকাল টেস্ট মোড চালু');
    };
  }
  function renderHandoversTab(slot, data) {
    var list = data.handover_requests || [];
    if (!list.length) {
      slot.innerHTML = '<div class="neo-card muted-center">এখনো কোনো সমিতি থেকে স্ট্যান্ডঅ্যালোন শিট হ্যান্ডওভারের আবেদন আসেনি।</div>';
      return;
    }

    slot.innerHTML =
      '<div class="neo-card" style="padding:12px 14px;">' +
        '<strong>স্ট্যান্ডঅ্যালোন শিট হ্যান্ডওভার অনুমোদন কিউ (' + FS.toBn(list.length) + ')</strong>' +
        '<div class="muted">আপনি "অনুমোদন" চাপলেই কেবল ক্লিন শিট কপি তৈরি হবে এবং সমিতি অ্যাডমিনের কাছে ডাউনলোড বাটন দেখাবে।</div>' +
      '</div>' +
      list.map(function(h) {
        var badge = h.status === 'pending'
          ? '<span class="badge badge-coral">পেন্ডিং</span>'
          : (h.status === 'approved' ? '<span class="badge badge-green">অনুমোদিত ✓</span>' : '<span class="badge">' + FS.esc(h.status) + '</span>');
        return '<div class="neo-card">' +
          '<div class="row-between" style="align-items:flex-start;">' +
            '<div>' +
              '<div style="font-weight:700;font-size:15px;">' + FS.esc(h.somity_name) + '</div>' +
              '<div class="muted">আবেদনকারী: ' + FS.esc(h.requester_name) + ' (' + FS.toBn(h.requester_phone) + ')</div>' +
              '<div class="muted">তারিখ: ' + FS.formatDateBn(h.created_at) + ' • KYC/নমিনি: <strong>' + (h.include_kyc ? 'সহ' : 'ছাড়া') + '</strong></div>' +
              (h.note ? '<div class="muted" style="margin-top:3px;">নোট: ' + FS.esc(h.note) + '</div>' : '') +
            '</div>' +
            badge +
          '</div>' +
          '<div class="row-gap" style="margin-top:10px;justify-content:flex-end;">' +
            (h.status === 'pending'
              ? '<button class="btn btn-sm btn-green" data-ho-dec="approve" data-ho-id="' + FS.esc(h.req_id) + '">অনুমোদন ও শিট তৈরি</button>' +
                '<button class="btn btn-sm btn-danger" data-ho-dec="reject" data-ho-id="' + FS.esc(h.req_id) + '">বাতিল</button>'
              : '') +
            (h.status === 'approved'
              ? '<button class="btn btn-sm btn-danger" data-ho-dec="revoke" data-ho-id="' + FS.esc(h.req_id) + '">লিংক বাতিল (Revoke)</button>'
              : '') +
          '</div>' +
        '</div>';
      }).join('');

    slot.querySelectorAll('[data-ho-dec]').forEach(function(btn) {
      btn.onclick = async function() {
        var dec = btn.getAttribute('data-ho-dec');
        var id = btn.getAttribute('data-ho-id');
        btn.disabled = true;
        if (dec === 'approve') FS.UI.toast('স্ট্যান্ডঅ্যালোন শিট তৈরি ও অনুমোদন হচ্ছে...');
        var res = await FS.Api.call('admin_handover_review', { req_id: id, decision: dec });
        FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
        if (res.ok) FS.AppAdmin.render(document.getElementById('view-app-admin'));
        else btn.disabled = false;
      };
    });
  }
})(window);


/* === MODULE: modules/admin-hub/index.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var hubQuery = '';

  FS.AdminHub = {
    render: function(slot, state) {
      var isOwner = state.role === 'owner';
      var calc = FS.LedgerCalc ? FS.LedgerCalc.compute(state) : { defaulters: [], activeLoansCount: 0 };
      var reqCount = (state.join_requests || []).length;
      var payReqCount = (state.payment_requests || []).filter(function(r) { return r.status === 'pending'; }).length;
      var bankReqCount = (state.bank_requests || []).filter(function(b) { return b.status === 'pending'; }).length;
      var unpaidCount = (calc.defaulters || []).length;
      var staffCount = (state.members || []).filter(function(m) {
        return m.status === 'active' && m.role !== 'member' && m.role !== 'owner';
      }).length;
      var polVer = (state.policies || []).length || 1;
      var session = FS.Auth.getSession();
      var pendingSync = (session && session.user && FS.Sync) ? FS.Sync.getPendingCount(session.user.user_id, FS.App.activeSomityId) : 0;

      // Build delegated responsibilities summary for Tier 3 Staff
      var myPerms = state.my_perms || FS.getDefaultRolePerms(state.role);
      var grantedList = Object.keys(FS.PERM_LABELS).filter(function(k) { return !!myPerms[k]; }).map(function(k) {
        return FS.PERM_LABELS[k];
      });

      var tiles = [
        {
          id: 'collect', icon: 'plus', title: 'কিস্তি ও জমা এন্ট্রি',
          sub: 'আদায়, অগ্রিম, মূলধন ও PNG রসিদ', badge: unpaidCount > 0 ? FS.toBn(unpaidCount) + ' বাকি' : '',
          show: FS.hasPerm(state, 'can_collect'),
          run: function() { FS.Ledger.openAddTxModal(state); }
        },
        {
          id: 'pay_reqs', icon: 'check', title: 'সেল্ফ পেমেন্ট অনুমোদন',
          sub: 'TrxID ও স্ক্রিনশট দেখে ১-ক্লিক অ্যাপ্রুভ', badge: payReqCount > 0 ? FS.toBn(payReqCount) + ' পেন্ডিং' : '',
          show: FS.hasPerm(state, 'can_collect'),
          run: function() { FS.SmartPay.openAdminPayRequestsModal(state); }
        },
        {
          id: 'pay_channels', icon: 'key', title: 'পেমেন্ট চ্যানেল ও ব্যাংক',
          sub: 'বিকাশ, নগদ, ব্যাংক নম্বর ও সেম-ব্যাংক অনুরোধ', badge: bankReqCount > 0 ? FS.toBn(bankReqCount) + ' অনুরোধ' : '',
          show: ['owner', 'admin', 'cashier'].indexOf(state.role) !== -1,
          run: function() { FS.SmartPay.openAdminPayChannelsModal(state); }
        },
        {
          id: 'kyc_dir', icon: 'book', title: 'KYC ডিরেক্টরি ও ID কার্ড',
          sub: 'সদস্য NID, নমিনি যাচাই ও ডিজিটাল ID কার্ড', badge: '',
          show: FS.hasPerm(state, 'can_approve_members') || isOwner,
          run: function() { FS.KycIdCard.openKycDirectoryModal(state); }
        },
        {
          id: 'members', icon: 'somity', title: 'সদস্য ও আবেদন',
          sub: 'নতুন সদস্য, জয়েন অ্যাপ্রুভ ও পাসবই', badge: reqCount > 0 ? FS.toBn(reqCount) + ' আবেদন' : '',
          show: FS.hasPerm(state, 'can_approve_members') || isOwner,
          run: function() { FS.MembersPolicy.setSubTab('members'); FS.App.switchTab('somity'); }
        },
        {
          id: 'delegate', icon: 'key', title: 'দায়িত্ব ভাগ ও স্টাফ',
          sub: 'Admin, Cashier, Officer, Auditor ও পারমিশন', badge: staffCount > 0 ? FS.toBn(staffCount) + ' জন' : '',
          show: isOwner,
          run: function() { FS.MembersPolicy.setSubTab('members'); FS.App.switchTab('somity'); FS.UI.toast('যেকোনো সদস্যের "ম্যানেজ" চেপে রোল ও দায়িত্ব ভাগ করুন'); }
        },
        {
          id: 'loans', icon: 'ledger', title: 'দ্বিমুখী ঋণ ও জামিনদার',
          sub: 'পাওনা, দেনা, জামিনদার ও EMI চেকলিস্ট', badge: calc.activeLoansCount > 0 ? FS.toBn(calc.activeLoansCount) + ' চলমান' : '',
          show: FS.hasPerm(state, 'can_manage_loans'),
          run: function() { FS.Ledger.setSubTab('loans'); FS.App.switchTab('ledger'); }
        },
        {
          id: 'bank_inv', icon: 'sparkles', title: 'ব্যাংক, বিনিয়োগ ও জমি',
          sub: 'মাল্টি-ব্যাংক, ব্যাংক FDR, জমি বায়না ও বিক্রয়', badge: (state.assets || []).filter(function(a) { return a.status === 'active'; }).length ? FS.toBn((state.assets || []).filter(function(a) { return a.status === 'active'; }).length) + ' সম্পদ' : '',
          show: ['owner', 'admin', 'cashier'].indexOf(state.role) !== -1,
          run: function() { FS.Ledger.setSubTab('bankinvest'); FS.App.switchTab('ledger'); }
        },
        {
          id: 'gov_hub', icon: 'book', title: 'সভা, শেয়ার, কমিটি ও NOC',
          sub: 'AGM সিদ্ধান্ত, শেয়ার হস্তান্তর, জরিমানা মওকুফ ও অর্থবছর লক', badge: '',
          show: ['owner', 'admin'].indexOf(state.role) !== -1,
          run: function() { FS.Ledger.setSubTab('gov'); FS.App.switchTab('ledger'); }
        },
        {
          id: 'policy', icon: 'book', title: 'নীতিমালা ও সম্মতি',
          sub: 'নিয়ম আপডেট ও সদস্য সম্মতি লগ', badge: 'v' + FS.toBn(polVer),
          show: FS.hasPerm(state, 'can_manage_policy'),
          run: function() { FS.MembersPolicy.setSubTab('policy'); FS.App.switchTab('somity'); }
        },
        {
          id: 'notice', icon: 'bell', title: 'অফিশিয়াল নোটিশ ও পোল',
          sub: 'পিন্ড নোটিশ, ভোট ও কমিটি রুম', badge: '',
          show: FS.hasPerm(state, 'can_post_notice') || FS.hasPerm(state, 'can_view_audit'),
          run: function() { FS.Chat.setChannel(FS.hasPerm(state, 'can_post_notice') ? 'announcements' : 'admin_room'); FS.App.switchTab('chat'); }
        },
        {
          id: 'audit', icon: 'receipt', title: 'লভ্যাংশ, রিপোর্ট ও অডিট',
          sub: 'Excel/PDF রিপোর্ট, লভ্যাংশ ও অডিট লগ', badge: '',
          show: FS.hasPerm(state, 'can_view_audit') || FS.hasPerm(state, 'can_export_reports'),
          run: function() { FS.Ledger.setSubTab(FS.hasPerm(state, 'can_view_audit') ? 'audit' : 'calendar'); FS.App.switchTab('ledger'); }
        },
        {
          id: 'settings', icon: 'settings', title: 'ব্র্যান্ডিং ও মডিউল',
          sub: 'লোগো, সিল, স্বাক্ষর ও টগল মডিউল', badge: '',
          show: FS.hasPerm(state, 'can_manage_settings'),
          run: function() { FS.MembersPolicy.setSubTab('settings'); FS.App.switchTab('somity'); }
        },
        {
          id: 'rep_center', icon: 'receipt', title: '১০-ধরনের রিপোর্ট কেন্দ্র',
          sub: '১২-মাস স্টেটমেন্ট, CSV, WhatsApp ও অডিট', badge: '১০টি',
          show: FS.hasPerm(state, 'can_export_reports') || isOwner,
          run: function() { FS.Reports.openReportCenterModal(state); }
        },
        {
          id: 'univ_edit', icon: 'settings', title: 'এন্ট্রি সংশোধন (গার্ডসহ)',
          sub: 'নেগেটিভ ক্যাশ গার্ড ও ১৫-মিনিট কুইক আনডু', badge: '',
          show: ['owner', 'admin'].indexOf(state.role) !== -1,
          run: function() { FS.ProTools.openUniversalEditorModal(state); }
        },
        {
          id: 'sec_scan', icon: 'check', title: 'ভ্যালিডেশন, ফ্রড ও এরর লগ',
          sub: '৫-পয়েন্ট অটো চেক, ফ্রড স্ক্যান ও ব্ল্যাকবক্স', badge: (FS.ErrorLog && FS.ErrorLog.list().length) ? FS.toBn(FS.ErrorLog.list().length) : '',
          show: FS.hasPerm(state, 'can_view_audit') || isOwner,
          run: function() { FS.ProTools.openSecurityAuditToolsModal(state); }
        },
        {
          id: 'widget_portal', icon: 'sparkles', title: 'উইজেট ও ওয়েব পোর্টাল',
          sub: 'গ্লাস উইজেট রঙ/স্বচ্ছতা ও ব্রাউজার পোর্টাল লিংক', badge: '',
          show: true,
          run: function() { FS.ProTools.openWidgetAndPortalModal(state); }
        },
        {
          id: 'sheet_ho', icon: 'book', title: 'স্ট্যান্ডঅ্যালোন শিট',
          sub: 'সদস্যদের আলাদা পেজসহ Google Sheet / Excel হ্যান্ডওভার', badge: 'নতুন',
          show: isOwner,
          run: function() { FS.MembersPolicy.setSubTab('backup'); FS.App.switchTab('somity'); }
        },
        {
          id: 'backup', icon: 'upload', title: 'ব্যাকআপ ও সিঙ্ক',
          sub: '৭-দিন ক্লাউড ব্যাকআপ ও সেফ রিস্টোর', badge: pendingSync > 0 ? FS.toBn(pendingSync) + ' পেন্ডিং' : '',
          show: FS.hasPerm(state, 'can_export_reports') || isOwner,
          run: function() { FS.MembersPolicy.setSubTab('backup'); FS.App.switchTab('somity'); }
        }
      ].filter(function(t) { return t.show; });

      var tierBadge = isOwner
        ? '<span class="badge badge-coral">সমিতি অ্যাডমিন (Owner • স্তর ২)</span>'
        : '<span class="badge badge-blue">দায়িত্বপ্রাপ্ত স্টাফ (' + FS.esc(FS.ROLE_LABELS[state.role] || state.role) + ' • স্তর ৩)</span>';

      slot.innerHTML =
        '<div class="neo-card">' +
          '<div style="margin-bottom:8px;">' + tierBadge + '</div>' +
          '<h3 style="margin:0 0 4px;">' + (isOwner ? 'সমিতি অ্যাডমিন কমান্ড হাব' : 'আমার বরাদ্দকৃত দায়িত্ব ও কাজের হাব') + '</h3>' +
          '<div class="muted">' +
            (isOwner
              ? 'আপনার সমিতির সকল কার্যক্রম এক জায়গায় সাজানো আছে। প্রয়োজনে সদস্যদের মাঝে দায়িত্ব ভাগ করে দিন।'
              : ('সমিতি অ্যাডমিন আপনাকে যেসব দায়িত্ব দিয়েছেন (' + FS.toBn(grantedList.length) + 'টি): ' + FS.esc(grantedList.join(' • ') || 'শুধু পঠন'))) +
          '</div>' +
        '</div>' +
        '<input id="hub-search" class="neo-input" value="' + FS.esc(hubQuery) + '" placeholder="কাজের নাম খুঁজুন (যেমন: কিস্তি, ঋণ, সিল, ব্যাকআপ)..." style="margin-bottom:12px;" />' +
        '<div class="hub-grid" id="hub-tiles-box"></div>';

      function drawTiles() {
        var q = hubQuery.toLowerCase();
        var filtered = tiles.filter(function(t) {
          if (!q) return true;
          return t.title.toLowerCase().indexOf(q) !== -1 || t.sub.toLowerCase().indexOf(q) !== -1;
        });
        var box = document.getElementById('hub-tiles-box');
        if (!filtered.length) {
          box.innerHTML = '<div class="glass-card muted-center" style="grid-column:span 2;">এই নামে কোনো টুল পাওয়া যায়নি।</div>';
          return;
        }
        box.innerHTML = filtered.map(function(t) {
          return '<button type="button" class="hub-tile" data-hub-id="' + t.id + '">' +
            (t.badge ? '<span class="hub-tile-badge">' + FS.esc(t.badge) + '</span>' : '') +
            '<span class="hub-tile-ico">' + FSIcons.svg(t.icon, 19) + '</span>' +
            '<span class="hub-tile-title">' + FS.esc(t.title) + '</span>' +
            '<span class="hub-tile-sub">' + FS.esc(t.sub) + '</span>' +
          '</button>';
        }).join('');

        box.querySelectorAll('[data-hub-id]').forEach(function(btn) {
          btn.onclick = function() {
            var item = filtered.find(function(x) { return x.id === btn.getAttribute('data-hub-id'); });
            if (item && item.run) item.run();
          };
        });
      }

      drawTiles();
      document.getElementById('hub-search').oninput = function(e) { hubQuery = e.target.value; drawTiles(); };
    }
  };
})(window);


/* === MODULE: modules/somity-home/index.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  FS.LedgerCalc = {
    compute: function(state, targetPeriod) {
      var openingCash = Math.max(0, Number((state.settings || {}).opening_cash || 0));
      var wallets = { cash: openingCash, bkash: 0, nagad: 0, bank: 0 };
      var memberPrincipal = {};
      var memberDividend = {};
      var memberSavings = {};
      var memberAdvanceCredit = {};
      var paidInPeriod = {};
      var totalSavings = 0;
      var totalFines = 0;
      var totalOfficeIn = 0;
      var totalOfficeOut = 0;
      var totalInvestProfit = 0;
      var totalInvestLoss = 0;
      var totalLoanDisbursed = 0;
      var totalLoanRepaid = 0;
      var totalLoanTaken = 0;
      var totalLoanTakenRepaid = 0;
      var totalAssetInvestOut = 0;
      var totalAssetReturnIn = 0;
      var totalDividend = 0;
      var period = FS.normalizePeriod(targetPeriod || FS.curPeriod());
      var todayStr = FS.formatDateBn(Date.now());
      var todayCollected = 0;

      // Include Legacy Deposits in memberPrincipal (separate from live wallet cash to avoid double counting)
      (state.members || []).forEach(function(m) {
        var cfg = FS.SmartPay ? FS.SmartPay.parseConfig(m) : { legacy_deposit: 0 };
        if (cfg.legacy_deposit > 0) {
          memberPrincipal[m.member_id] = (memberPrincipal[m.member_id] || 0) + cfg.legacy_deposit;
          memberSavings[m.member_id] = (memberSavings[m.member_id] || 0) + cfg.legacy_deposit;
        }
      });

      (state.ledger || []).forEach(function(tx) {
        if (String(tx.is_voided) === 'yes') return;
        var amt = Number(tx.amount) || 0;
        var acc = wallets.hasOwnProperty(tx.account_type) ? tx.account_type : 'cash';
        var t = String(tx.type || 'installment');
        var isToday = FS.formatDateBn(tx.created_at) === todayStr;

        if (t === 'installment' || t === 'deposit') {
          wallets[acc] += amt;
          totalSavings += amt;
          if (tx.member_id) {
            memberPrincipal[tx.member_id] = (memberPrincipal[tx.member_id] || 0) + amt;
            memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
            var txPer = FS.normalizePeriod(tx.period);
            if (txPer === period) {
              paidInPeriod[tx.member_id] = (paidInPeriod[tx.member_id] || 0) + amt;
              if (String(tx.is_advance) === 'yes') {
                memberAdvanceCredit[tx.member_id] = (memberAdvanceCredit[tx.member_id] || 0) + amt;
              }
            }
          }
          if (isToday) todayCollected += amt;
        } else if (t === 'onetime_capital') {
          wallets[acc] += amt;
          totalSavings += amt;
          if (tx.member_id) {
            memberPrincipal[tx.member_id] = (memberPrincipal[tx.member_id] || 0) + amt;
            memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
          }
          if (isToday) todayCollected += amt;
        } else if (t === 'withdraw') {
          wallets[acc] -= amt;
          totalSavings -= amt;
          if (tx.member_id) {
            memberPrincipal[tx.member_id] = (memberPrincipal[tx.member_id] || 0) - amt;
            memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) - amt;
          }
        } else if (t === 'fine') {
          wallets[acc] += amt;
          totalFines += amt;
          if (isToday) todayCollected += amt;
        } else if (t === 'office_income') {
          wallets[acc] += amt;
          totalOfficeIn += amt;
          if (isToday) todayCollected += amt;
        } else if (t === 'office_expense') {
          wallets[acc] -= amt;
          totalOfficeOut += amt;
        } else if (t === 'invest_profit') {
          wallets[acc] += amt;
          totalInvestProfit += amt;
        } else if (t === 'invest_loss') {
          wallets[acc] -= amt;
          totalInvestLoss += amt;
        } else if (t === 'loan_disburse') {
          wallets[acc] -= amt;
          totalLoanDisbursed += amt;
        } else if (t === 'loan_repay') {
          wallets[acc] += amt;
          totalLoanRepaid += amt;
          if (isToday) todayCollected += amt;
        } else if (t === 'loan_taken') {
          wallets[acc] += amt;
          totalLoanTaken += amt;
        } else if (t === 'loan_taken_repay') {
          wallets[acc] -= amt;
          totalLoanTakenRepaid += amt;
        } else if (t === 'transfer_in') {
          wallets[acc] += amt;
        } else if (t === 'transfer_out') {
          wallets[acc] -= amt;
        } else if (t === 'asset_invest') {
          wallets[acc] -= amt;
          totalAssetInvestOut += amt;
        } else if (t === 'asset_return') {
          wallets[acc] += amt;
          totalAssetReturnIn += amt;
        } else if (t === 'dividend') {
          totalDividend += amt;
          if (tx.member_id) {
            memberDividend[tx.member_id] = (memberDividend[tx.member_id] || 0) + amt;
            memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
          }
        }
      });

      var activeLoansCount = 0;
      var totalLoansReceivable = 0;
      var totalLoansPayable = 0;
      (state.loans || []).forEach(function(ln) {
        if (ln.status === 'active') {
          var lm = {}; try { lm = JSON.parse(ln.meta_json || '{}'); } catch (e) {}
          var totalDue = Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100);
          var rem = Math.max(0, totalDue - Number(ln.paid_amount || 0));
          if (lm.direction === 'taken') {
            totalLoansPayable += rem;
          } else {
            activeLoansCount++;
            totalLoansReceivable += rem;
          }
        }
      });

      var liquidTotal = wallets.cash + wallets.bkash + wallets.nagad + wallets.bank;
      var loanCashNetOut = totalLoanDisbursed - totalLoanRepaid;
      var payableCashNetIn = totalLoanTaken - totalLoanTakenRepaid;
      var assetNetInvested = totalAssetInvestOut - totalAssetReturnIn;
      var netProfit = totalFines + totalOfficeIn + totalInvestProfit - totalOfficeOut - totalInvestLoss - totalDividend;

      // Exact Double-Entry Identity:
      // Assets (Liquid Wallets + Net Loan Out + Net Capital Invested in Assets) === Opening Cash + Payables + Member Savings + Dividends + Net Profit
      var assetsSide = Math.round(liquidTotal + loanCashNetOut + assetNetInvested);
      var equitySide = Math.round(openingCash + payableCashNetIn + totalSavings + totalDividend + netProfit);
      var doubleEntryDiff = Math.abs(assetsSide - equitySide);
      var doubleEntryOk = doubleEntryDiff === 0;

      var totalFund = Math.round(liquidTotal + totalLoansReceivable + Math.max(0, assetNetInvested));
      var activeMembers = (state.members || []).filter(function(m) { return m.status === 'active'; });
      var instAmt = Number((state.settings || {}).installment_amount || 500);
      var expectedMonthly = activeMembers.reduce(function(acc, m) {
        var r = FS.SmartPay ? FS.SmartPay.getRateForMonth(state, m, period) : (Math.max(1, Number(m.shares || 1)) * instAmt);
        return acc + r;
      }, 0);

      var collectedMonthly = 0;
      var defaulters = [];
      var paidMembers = [];

      activeMembers.forEach(function(m) {
        var req = FS.SmartPay ? FS.SmartPay.getRateForMonth(state, m, period) : (Math.max(1, Number(m.shares || 1)) * instAmt);
        var effPaid = paidInPeriod[m.member_id] || 0;
        var advCredit = memberAdvanceCredit[m.member_id] || 0;
        collectedMonthly += Math.min(req, effPaid);
        if (effPaid < req) {
          defaulters.push({ member: m, required: req, paid: effPaid, due: req - effPaid });
        } else {
          paidMembers.push({ member: m, required: req, paid: effPaid, isAdvanceCovered: advCredit > 0 });
        }
      });

      var pct = expectedMonthly > 0 ? Math.min(100, Math.round((collectedMonthly / expectedMonthly) * 100)) : 0;

      return {
        period: period,
        wallets: wallets,
        liquidTotal: liquidTotal,
        totalFund: totalFund,
        totalSavings: totalSavings,
        totalFines: totalFines,
        totalOfficeIn: totalOfficeIn,
        totalOfficeOut: totalOfficeOut,
        totalDividend: totalDividend,
        openingCash: openingCash,
        totalLoansReceivable: Math.round(totalLoansReceivable),
        totalLoansPayable: Math.round(totalLoansPayable),
        assetNetInvested: Math.round(Math.max(0, assetNetInvested)),
        totalInvestProfit: Math.round(totalInvestProfit),
        totalInvestLoss: Math.round(totalInvestLoss),
        activeLoansCount: activeLoansCount,
        netProfit: Math.round(netProfit),
        todayCollected: Math.round(todayCollected),
        memberPrincipal: memberPrincipal,
        memberDividend: memberDividend,
        memberSavings: memberSavings,
        paidInPeriod: paidInPeriod,
        expectedMonthly: expectedMonthly,
        collectedMonthly: collectedMonthly,
        collectionPct: pct,
        activeMembers: activeMembers,
        defaulters: defaulters,
        paidMembers: paidMembers,
        assetsSide: assetsSide,
        equitySide: equitySide,
        doubleEntryDiff: doubleEntryDiff,
        doubleEntryOk: doubleEntryOk
      };
    }
  };

  var dashPeriod = FS.curPeriod();
  var BN_MONTHS_SHORT = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];

  FS.SomityHome = {
    render: function(container, state) {
      var session = FS.Auth.getSession();
      var myUid = session && session.user ? session.user.user_id : '';
      var myMem = (state.members || []).find(function(m) { return m.user_id === myUid && m.status === 'active'; });
      var c = FS.LedgerCalc.compute(state, dashPeriod);
      var mySavings = myMem ? (c.memberSavings[myMem.member_id] || 0) : 0;
      var isStaff = FS.hasPerm(state, 'can_collect');
      var isAdmin = FS.hasPerm(state, 'can_approve_members');
      var isHubUser = state.role !== 'member';
      var isPro = FS.getUiMode() === 'pro';

      var pinned = (state.chat || []).filter(function(m) { return m.is_pinned === 'yes'; }).slice(-1)[0];
      var latestPolVer = (state.policies || []).length || 1;
      var myAck = (state.policy_acks || []).some(function(a) { return a.user_id === myUid && Number(a.policy_version) === latestPolVer; });

      var html = '';

      // 1. Pinned Official Notice Banner
      if (pinned) {
        html += '<div class="glass-card" style="border-left:4px solid var(--accent);padding:12px 14px;">' +
          '<div class="row-between"><span class="badge badge-coral">পিন্ড নোটিশ</span><span class="muted">' + FS.formatDateBn(pinned.created_at) + '</span></div>' +
          '<div style="margin-top:6px;font-weight:700;">' + FS.esc(pinned.text) + '</div>' +
        '</div>';
      }

      // 2. Policy Ack & Pending Join Requests Alerts
      if (!myAck) {
        html += '<div class="glass-card row-between" style="padding:11px 14px;">' +
          '<div><strong>নীতিমালা (v' + FS.toBn(latestPolVer) + ') সম্মতি বাকি</strong><div class="muted">পড়ে "আমি একমত" বাটনে ট্যাপ করুন</div></div>' +
          '<button id="hm-go-pol" class="btn btn-sm btn-coral">দেখুন</button>' +
        '</div>';
      }
      var pendingPayReqs = (state.payment_requests || []).filter(function(r) { return r.status === 'pending'; });
      if (isStaff && pendingPayReqs.length > 0) {
        html += '<div class="glass-card row-between" style="border-left:4px solid #10B981;padding:11px 14px;">' +
          '<div><strong>' + FS.toBn(pendingPayReqs.length) + 'টি সেল্ফ পেমেন্ট রিকোয়েস্ট</strong><div class="muted">যাচাই করে ১-ক্লিকে অনুমোদন করুন</div></div>' +
          '<button id="hm-go-payreqs" class="btn btn-sm btn-green">দেখুন</button>' +
        '</div>';
      }
      if (isAdmin && (state.join_requests || []).length > 0) {
        html += '<div class="glass-card row-between" style="padding:11px 14px;">' +
          '<div><strong>' + FS.toBn(state.join_requests.length) + ' জন নতুন যোগদানের আবেদন</strong><div class="muted">সদস্য ট্যাবে অ্যাপ্রুভ করুন</div></div>' +
          '<button id="hm-go-reqs" class="btn btn-sm btn-blue">অ্যাপ্রুভ</button>' +
        '</div>';
      }

      // 3. Main 3D Neumorphic Statistic Donut Card + Double-Entry Proof
      html +=
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:6px;">' +
            '<div>' +
              '<div class="row-gap" style="gap:6px;"><input id="hm-dash-month" type="month" class="neo-input" value="' + FS.esc(c.period) + '" style="width:138px;padding:4px 8px;font-size:12px;" /></div>' +
              '<div style="font-weight:700;font-size:15.5px;margin-top:4px;">মাসিক কিস্তি আদায়ের হার</div>' +
            '</div>' +
            '<span class="badge ' + (c.doubleEntryOk ? 'badge-green' : 'badge-coral') + '">' +
              (c.doubleEntryOk ? 'ডাবল-এন্ট্রি মিল ✓' : 'অমিল: ' + FS.taka(c.doubleEntryDiff)) +
            '</span>' +
          '</div>' +
          FSCharts.renderNeoDonut(c.collectionPct, 'মাসিক আদায়', FS.taka(c.collectedMonthly)) +
          '<div class="grid-2" style="margin-top:10px;">' +
            '<div class="neo-inset" style="padding:10px;">' +
              '<div class="muted">মোট তহবিল (বকেয়া ঋণসহ)</div>' +
              '<div style="font-weight:700;font-size:16px;color:var(--accent-blue);">' + FS.taka(c.totalFund) + '</div>' +
            '</div>' +
            '<div class="neo-inset" style="padding:10px;">' +
              '<div class="muted">আমার নিজস্ব সঞ্চয়</div>' +
              '<div style="font-weight:700;font-size:16px;color:var(--accent-green);">' + FS.taka(mySavings) + '</div>' +
            '</div>' +
          '</div>' +
          (isPro ?
            '<div class="neo-inset" style="margin-top:10px;font-size:12.5px;">' +
              '<div class="row-between"><span class="muted">আজকের মোট আদায়</span><strong>' + FS.taka(c.todayCollected) + '</strong></div>' +
              '<div class="row-between" style="margin-top:4px;"><span class="muted">চলমান ঋণ (' + FS.toBn(c.activeLoansCount) + 'টি) বকেয়া</span><strong>' + FS.taka(c.totalLoansReceivable) + '</strong></div>' +
              '<div class="row-between" style="margin-top:4px;"><span class="muted">বিনিয়োগকৃত মূলধন (FDR/জমি/প্রকল্প)</span><strong>' + FS.taka(c.assetNetInvested) + '</strong></div>' +
              '<div class="row-between" style="margin-top:4px;"><span class="muted">সমিতির দেনা (Loan Payable)</span><strong style="color:var(--accent);">' + FS.taka(c.totalLoansPayable) + '</strong></div>' +
              '<div class="row-between" style="margin-top:4px;"><span class="muted">বণ্টনযোগ্য নিট মুনাফা</span><strong style="color:var(--accent-green);">' + FS.taka(c.netProfit) + '</strong></div>' +
            '</div>' : '') +
        '</div>';

      // 4. 4-Wallet Breakdown (Cash / bKash / Nagad / Bank)
      html +=
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:10px;">' +
            '<span style="font-weight:700;">টাকা কোথায় আছে (৪ ওয়ালেট)</span>' +
            '<span class="badge badge-blue">মোট নগদ: ' + FS.taka(c.liquidTotal) + '</span>' +
          '</div>' +
          '<div class="grid-2">' +
            ['cash', 'bkash', 'nagad', 'bank'].map(function(k) {
              return '<div class="wallet-card">' +
                '<span class="muted">' + FS.WALLET_LABELS[k] + '</span>' +
                '<span class="wallet-val">' + FS.taka(c.wallets[k]) + '</span>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>';

      // 4.5 Asset Allocation Bar + 12-Month Annual Deposit Chart + Collapsible Summary Hub
      var allocParts = [
        { label: 'হাতে নগদ', val: Math.max(0, c.wallets.cash), color: '#10B981' },
        { label: 'মোবাইল ব্যাংকিং', val: Math.max(0, c.wallets.bkash + c.wallets.nagad), color: '#F59E0B' },
        { label: 'ব্যাংক', val: Math.max(0, c.wallets.bank), color: '#3B82F6' },
        { label: 'বিনিয়োগ/FDR/জমি', val: Math.max(0, c.assetNetInvested), color: '#7C3AED' },
        { label: 'ঋণ পাওনা', val: Math.max(0, c.totalLoansReceivable), color: '#FA5238' }
      ];
      var allocTotal = allocParts.reduce(function(a, p) { return a + p.val; }, 0);
      var selYear = String(c.period || FS.curPeriod()).slice(0, 4);
      var monthlyTotals = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      (state.ledger || []).forEach(function(tx) {
        if (String(tx.is_voided) === 'yes') return;
        if (['installment', 'deposit', 'onetime_capital'].indexOf(tx.type) === -1) return;
        var tp = FS.normalizePeriod(tx.period);
        if (tp.indexOf(selYear + '-') === 0) {
          var mIdx = Math.max(0, Math.min(11, (parseInt(tp.slice(5, 7), 10) || 1) - 1));
          monthlyTotals[mIdx] += Number(tx.amount || 0);
        }
      });
      var maxMonthVal = Math.max.apply(null, monthlyTotals) || 1;

      html +=
        '<div class="neo-card">' +
          '<div class="row-between"><span style="font-weight:700;">সম্পদের বণ্টন (Asset Allocation)</span><span class="badge badge-green">' + FS.taka(allocTotal) + '</span></div>' +
          '<div class="alloc-bar">' +
            (allocTotal > 0
              ? allocParts.map(function(p) {
                  var w = (p.val / allocTotal) * 100;
                  return w > 0 ? '<div class="alloc-seg" style="width:' + w.toFixed(1) + '%;background:' + p.color + ';"></div>' : '';
                }).join('')
              : '') +
          '</div>' +
          '<div class="alloc-legend">' +
            allocParts.map(function(p) {
              return '<div class="alloc-leg-item"><span class="alloc-dot" style="background:' + p.color + ';"></span><span class="muted">' + p.label + '</span><strong style="margin-left:auto;">' + FS.taka(p.val) + '</strong></div>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div class="neo-card">' +
          '<div class="row-between"><span style="font-weight:700;">১২ মাসের বার্ষিক জমা (' + FS.toBn(selYear) + ')</span><button id="hm-open-repcenter" class="btn btn-sm btn-gold">রিপোর্ট কেন্দ্র</button></div>' +
          '<div class="year-bars">' +
            monthlyTotals.map(function(v, idx) {
              var h = v > 0 ? Math.max(10, Math.round((v / maxMonthVal) * 100)) : 4;
              return '<div class="year-bar-col" title="' + BN_MONTHS_SHORT[idx] + ': ' + FS.taka(v) + '">' +
                '<div class="year-bar-track"><div class="year-bar-fill" style="height:' + h + '%;opacity:' + (v > 0 ? '1' : '0.2') + ';"></div></div>' +
                '<div class="year-bar-lbl">' + BN_MONTHS_SHORT[idx] + '</div>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<details class="neo-fold">' +
          '<summary><span>আর্থিক সামারি হাব (বিনিয়োগ, লাভ-ক্ষতি ও ঋণ)</span><span class="muted">বিস্তারিত ▾</span></summary>' +
          '<div class="fold-body" style="padding-top:10px;font-size:12.5px;">' +
            '<div class="row-between" style="padding:4px 0;"><span class="muted">মোট বিনিয়োগ (প্রকল্প + FDR + জমি)</span><strong>' + FS.taka(c.assetNetInvested) + '</strong></div>' +
            '<div class="row-between" style="padding:4px 0;"><span class="muted">সমিতির ঋণ পাওনা (Given)</span><strong style="color:var(--accent-blue);">' + FS.taka(c.totalLoansReceivable) + '</strong></div>' +
            '<div class="row-between" style="padding:4px 0;"><span class="muted">সমিতির ঋণ দেনা (Taken)</span><strong style="color:var(--accent);">' + FS.taka(c.totalLoansPayable) + '</strong></div>' +
            '<div class="row-between" style="padding:4px 0;"><span class="muted">বিনিয়োগ ও অন্যান্য আয়</span><strong style="color:var(--accent-green);">' + FS.taka(c.totalOfficeIn + c.totalInvestProfit + c.totalFines) + '</strong></div>' +
            '<div class="row-between" style="padding:4px 0;"><span class="muted">অফিস ব্যয় ও ক্ষতি</span><strong style="color:var(--accent);">' + FS.taka(c.totalOfficeOut + c.totalInvestLoss) + '</strong></div>' +
            '<div class="row-between" style="padding:4px 0;border-top:1px solid rgba(148,163,184,0.2);margin-top:4px;"><strong>বণ্টনযোগ্য নিট লাভ</strong><strong style="color:var(--accent-green);">' + FS.taka(c.netProfit) + '</strong></div>' +
          '</div>' +
        '</details>';

      // 5. Role-Specific Quick Actions (Tier 2 Owner / Tier 3 Delegated Staff / Tier 4 Member)
      var appCfg = FS.Auth.getAppConfig();
      if (appCfg.broadcast_notice) {
        html = '<div class="broadcast-strip"><strong>সিস্টেম নোটিশ: </strong>' + FS.esc(appCfg.broadcast_notice) + '</div>' + html;
      }
      if (isHubUser) {
        html +=
          '<div class="grid-2" style="margin-bottom:10px;">' +
            (isStaff
              ? '<button id="qa-collect" class="btn btn-coral">' + FSIcons.svg('plus', 16) + ' কিস্তি / জমা এন্ট্রি</button>'
              : '<button id="qa-ledger" class="btn btn-blue">' + FSIcons.svg('ledger', 16) + ' হিসাব ও অডিট</button>') +
            (isStaff
              ? '<button id="qa-expense" class="btn btn-blue">− খরচ / ব্যয় এন্ট্রি</button>'
              : '<button id="qa-hub" class="btn btn-gold">' + FSIcons.svg('settings', 16) + ' আমার দায়িত্ব</button>') +
          '</div>' +
          (isStaff
            ? '<button id="qa-hub" class="btn btn-gold" style="width:100%;margin-bottom:14px;">' + FSIcons.svg('settings', 16) + (state.role === 'owner' ? ' সমিতি অ্যাডমিন কমান্ড হাব' : ' আমার বরাদ্দকৃত দায়িত্ব হাব') + '</button>'
            : '');
      } else {
        html +=
          '<div class="neo-card" style="padding:13px;">' +
            '<div class="row-between" style="margin-bottom:8px;">' +
              '<div><strong>আমার সদস্য পোর্টাল</strong><div class="muted">কিস্তি পাঠান, ID কার্ড, KYC ও পাসবই</div></div>' +
              '<span class="badge badge-blue">স্তর ৪</span>' +
            '</div>' +
            (myMem && FS.SmartPay ? (function() {
              var ms = FS.SmartPay.computeMemberStatus(state, myMem);
              return '<div class="neo-inset" style="margin-bottom:9px;font-size:12px;">' +
                '<div class="row-between"><span>পরিশোধিত মাস:</span><strong>' + FS.esc(ms.paidThroughLabel) + '</strong></div>' +
                (ms.initialDepositRequired > 0 ? '<div class="row-between" style="margin-top:3px;"><span>প্রাথমিক জমা:</span><strong>' + FS.taka(ms.initialDepositPaid) + ' / ' + FS.taka(ms.initialDepositRequired) + '</strong></div>' : '') +
                '<div class="row-between" style="margin-top:3px;"><span>অবস্থা:</span><strong style="color:' + (ms.dueAmount > 0 ? 'var(--accent)' : 'var(--accent-green)') + ';">' +
                  (ms.dueAmount > 0 ? ('বকেয়া ' + FS.taka(ms.dueAmount) + ' (' + FS.toBn(ms.dueMonths) + ' মাস)') : (ms.advanceAmount > 0 ? ('অগ্রিম ' + FS.taka(ms.advanceAmount) + ' (' + FS.toBn(ms.advanceMonths) + ' মাস)') : 'হালনাগাদ ✓')) +
                '</strong></div>' +
              '</div>';
            })() : '') +
            '<button id="qa-self-pay" class="btn btn-coral" style="width:100%;margin-bottom:8px;">' + FSIcons.svg('plus', 15) + ' আমি কিস্তি পাঠিয়েছি (পেমেন্ট রিকোয়েস্ট)</button>' +
            '<div class="grid-2">' +
              '<button id="qa-my-idcard" class="btn btn-sm btn-gold">আমার ID কার্ড</button>' +
              '<button id="qa-my-kyc" class="btn btn-sm btn-blue">আমার KYC ও পাসবই</button>' +
            '</div>' +
          '</div>';
      }

      // 5.5 High-Due Priority Alert (Multi-Month Arrears)
      var highDues = FS.SmartPay ? FS.SmartPay.getHighDueList(state) : [];
      if (isStaff && highDues.length > 0) {
        html += '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:8px;">' +
            '<strong>সর্বোচ্চ বকেয়া অগ্রাধিকার (High-Due)</strong>' +
            '<span class="badge badge-coral">' + FS.toBn(highDues.length) + ' জন</span>' +
          '</div>' +
          highDues.slice(0, 4).map(function(x) {
            return '<div class="matrix-row">' +
              '<div><strong>' + FS.esc(x.member.name) + '</strong> <span class="muted">#' + FS.esc(FS.padMemberNo(x.member.member_no)) + '</span>' +
              '<div class="muted">মোট বকেয়া: <strong style="color:var(--accent);">' + FS.taka(x.status.dueAmount) + '</strong> (' + FS.toBn(x.status.dueMonths) + ' মাস)</div></div>' +
              '<button class="btn btn-sm btn-coral" data-qpay="' + FS.esc(x.member.member_id) + '" data-qamt="' + x.status.dueAmount + '">আদায়</button>' +
            '</div>';
          }).join('') +
        '</div>';
      }

      // 6. Morning Daily Collection & Defaulter List with 1-Tap Collect + Free SMS/WhatsApp
      html +=
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:10px;">' +
            '<div>' +
              '<div style="font-weight:700;">আজকের আদায় ও বকেয়া তালিকা</div>' +
              '<div class="muted">পরিশোধিত: ' + FS.toBn(c.paidMembers.length) + ' • বাকি: ' + FS.toBn(c.defaulters.length) + ' জন</div>' +
            '</div>' +
            '<div class="row-gap" style="gap:5px;">' +
              (c.defaulters.length > 0 ? '<button id="btn-wa-all-due" class="btn btn-sm btn-green">বকেয়া WhatsApp</button>' : '') +
              '<span class="badge badge-coral">তারিখ: ' + FS.toBn((state.settings || {}).due_day || 10) + '</span>' +
            '</div>' +
          '</div>' +
          (c.defaulters.length === 0
            ? '<div class="neo-inset muted-center" style="color:var(--accent-green);font-weight:700;">সকল সদস্য চলতি মাসের কিস্তি পরিশোধ করেছেন ✓</div>'
            : c.defaulters.slice(0, isPro ? 60 : 8).map(function(item) {
                var m = item.member;
                return '<div class="matrix-row">' +
                  '<div>' +
                    '<div style="font-weight:700;">' + FS.esc(m.name) + ' <span class="muted">#' + FS.esc(FS.padMemberNo(m.member_no)) + '</span></div>' +
                    '<div class="muted">বকেয়া: <strong style="color:var(--accent);">' + FS.taka(item.due) + '</strong> • ' + FS.esc(m.area || 'সাধারণ') + '</div>' +
                  '</div>' +
                  '<div class="row-gap" style="gap:5px;">' +
                    (isStaff ? '<button class="btn btn-sm btn-green" data-qpay="' + FS.esc(m.member_id) + '" data-qamt="' + item.due + '">আদায়</button>' : '') +
                    '<button class="btn btn-sm" data-qsms="' + FS.esc(m.phone) + '" data-qname="' + FS.esc(m.name) + '" data-qdue="' + item.due + '">SMS</button>' +
                  '</div>' +
                '</div>';
              }).join('')
          ) +
        '</div>';

      // 7. Recent Transactions & Expenses Feed (Latest 6 Entries directly on Home Page!)
      var memNameMap = {};
      (state.members || []).forEach(function(m) { memNameMap[m.member_id] = m.name; });
      var recentTxs = (state.ledger || []).filter(function(t) { return String(t.is_voided) !== 'yes'; })
        .sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); })
        .slice(0, 6);

      html +=
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:10px;">' +
            '<div>' +
              '<div style="font-weight:700;">সাম্প্রতিক লেনদেন ও খরচের বিবরণী</div>' +
              '<div class="muted">সর্বশেষ ' + FS.toBn(recentTxs.length) + 'টি এন্ট্রি (কিস্তি, আয়, ব্যয় ও ঋণ)</div>' +
            '</div>' +
            '<button id="hm-all-ledger" class="btn btn-sm btn-gold">সব দেখুন →</button>' +
          '</div>' +
          (recentTxs.length === 0
            ? '<div class="neo-inset muted-center">এখনো কোনো লেনদেন বা খরচ এন্ট্রি হয়নি।</div>'
            : recentTxs.map(function(tx) {
                var isOut = ['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'transfer_out', 'asset_invest', 'invest_loss'].indexOf(tx.type) !== -1;
                var actorName = tx.member_id ? (memNameMap[tx.member_id] || tx.member_id) : 'সমিতি অফিস';
                return '<div class="matrix-row">' +
                  '<div style="flex:1;min-width:0;">' +
                    '<div style="font-weight:700;font-size:13px;">' + FS.esc(actorName) + ' <span class="badge ' + (isOut ? 'badge-coral' : 'badge-blue') + '">' + FS.esc(FS.TX_TYPE_LABELS[tx.type] || tx.type) + '</span></div>' +
                    '<div class="muted" style="margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' +
                      FS.formatDateBn(tx.created_at) + ' • ' + FS.esc(FS.WALLET_LABELS[tx.account_type] || tx.account_type) +
                      (tx.note ? ' • ' + FS.esc(tx.note) : '') +
                    '</div>' +
                  '</div>' +
                  '<div style="text-align:right;margin-left:8px;">' +
                    '<div style="font-weight:700;font-size:13.5px;color:' + (isOut ? 'var(--accent)' : 'var(--accent-green)') + ';">' + (isOut ? '- ' : '+ ') + FS.taka(tx.amount) + '</div>' +
                    '<button class="btn btn-sm" style="padding:3px 8px;margin-top:3px;font-size:10.5px;" data-hm-rcpt="' + FS.esc(tx.tx_id) + '">রসিদ</button>' +
                  '</div>' +
                '</div>';
              }).join('')
          ) +
        '</div>';

      container.innerHTML = html;

      if (document.getElementById('hm-dash-month')) {
        document.getElementById('hm-dash-month').onchange = function(e) {
          dashPeriod = e.target.value || FS.curPeriod();
          FS.SomityHome.render(container, state);
        };
      }
      if (document.getElementById('hm-open-repcenter')) {
        document.getElementById('hm-open-repcenter').onclick = function() {
          if (FS.Reports && FS.Reports.openReportCenterModal) FS.Reports.openReportCenterModal(state);
        };
      }
      if (document.getElementById('btn-wa-all-due')) {
        document.getElementById('btn-wa-all-due').onclick = function() {
          var lines = ['*' + (state.settings.name || 'সমিতি') + ' — বকেয়া তালিকা (' + FS.toBn(c.period) + ')*'];
          c.defaulters.forEach(function(item, i) {
            lines.push(FS.toBn(i + 1) + '. ' + item.member.name + ' (#' + FS.padMemberNo(item.member.member_no) + ') — ' + FS.taka(item.due));
          });
          var totDue = c.defaulters.reduce(function(a, x) { return a + x.due; }, 0);
          lines.push('মোট বকেয়া: ' + FS.taka(totDue));
          FS.UI.sendFreeWhatsApp('', lines.join('\n'));
        };
      }
      if (document.getElementById('hm-go-pol')) {
        document.getElementById('hm-go-pol').onclick = function() { FS.MembersPolicy.setSubTab('policy'); FS.App.switchTab('somity'); };
      }
      if (document.getElementById('hm-go-reqs')) {
        document.getElementById('hm-go-reqs').onclick = function() { FS.MembersPolicy.setSubTab('members'); FS.App.switchTab('somity'); };
      }
      if (document.getElementById('qa-collect')) {
        document.getElementById('qa-collect').onclick = function() { FS.Ledger.openAddTxModal(state); };
      }
      if (document.getElementById('qa-expense')) {
        document.getElementById('qa-expense').onclick = function() { FS.Ledger.openAddTxModal(state, '', 0, 'office_expense'); };
      }
      if (document.getElementById('hm-all-ledger')) {
        document.getElementById('hm-all-ledger').onclick = function() { FS.Ledger.setSubTab('tx'); FS.App.switchTab('ledger'); };
      }
      container.querySelectorAll('[data-hm-rcpt]').forEach(function(b) {
        b.onclick = function() {
          var tx = (state.ledger || []).find(function(x) { return x.tx_id === b.getAttribute('data-hm-rcpt'); });
          if (tx && FS.Reports) FS.Reports.openReceiptModal(state, tx);
        };
      });
      if (document.getElementById('qa-ledger')) {
        document.getElementById('qa-ledger').onclick = function() { FS.App.switchTab('ledger'); };
      }
      if (document.getElementById('qa-hub')) {
        document.getElementById('qa-hub').onclick = function() { FS.MembersPolicy.setSubTab('hub'); FS.App.switchTab('somity'); };
      }
      if (document.getElementById('hm-go-payreqs')) {
        document.getElementById('hm-go-payreqs').onclick = function() { FS.SmartPay.openAdminPayRequestsModal(state); };
      }
      if (document.getElementById('qa-self-pay')) {
        document.getElementById('qa-self-pay').onclick = function() { FS.SmartPay.openSelfPayModal(state); };
      }
      if (document.getElementById('qa-my-idcard') && myMem && FS.KycIdCard) {
        document.getElementById('qa-my-idcard').onclick = function() { FS.KycIdCard.openIdCardModal(state, myMem.member_id); };
      }
      if (document.getElementById('qa-my-kyc') && myMem && FS.KycIdCard) {
        document.getElementById('qa-my-kyc').onclick = function() { FS.KycIdCard.openKycModal(state, myMem.member_id); };
      }

      container.querySelectorAll('[data-qpay]').forEach(function(btn) {
        btn.onclick = function() {
          FS.Ledger.openAddTxModal(state, btn.getAttribute('data-qpay'), Number(btn.getAttribute('data-qamt')));
        };
      });

      container.querySelectorAll('[data-qsms]').forEach(function(btn) {
        btn.onclick = function() {
          var name = btn.getAttribute('data-qname');
          var due = Number(btn.getAttribute('data-qdue'));
          var phone = btn.getAttribute('data-qsms');
          var msg = 'আসসালামু আলাইকুম ' + name + ', "' + (state.settings.name || 'সমিতি') + '"-এর চলতি মাসের বকেয়া কিস্তি ' + FS.taka(due) + ' পরিশোধের অনুরোধ রইল।';
          FS.UI.openModal('১-ট্যাপ ফ্রি রিমাইন্ডার',
            '<div class="neo-inset" style="margin-bottom:12px;">' + FS.esc(msg) + '</div>' +
            '<div class="grid-2">' +
              '<button id="rm-sms" class="btn btn-blue">SMS পাঠান</button>' +
              '<button id="rm-wa" class="btn btn-green">WhatsApp পাঠান</button>' +
            '</div>',
            function() {
              document.getElementById('rm-sms').onclick = function() { FS.UI.sendFreeSms(phone, msg); };
              document.getElementById('rm-wa').onclick = function() { FS.UI.sendFreeWhatsApp(phone, msg); };
            }
          );
        };
      });
    }
  };
})(window);


/* === MODULE: modules/smart-pay/index.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  var BN_MO_NAMES = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];

  function ymToIdx(ym) {
    var p = FS.normalizePeriod(ym || FS.curPeriod()).split('-');
    return (Number(p[0]) || 2026) * 12 + ((Number(p[1]) || 1) - 1);
  }

  function idxToYm(idx) {
    var y = Math.floor(idx / 12);
    var m = (idx % 12) + 1;
    return y + '-' + String(m).padStart(2, '0');
  }

  function prettyYmBn(ym) {
    var p = FS.normalizePeriod(ym || '').split('-');
    var y = Number(p[0] || 0), m = Number(p[1] || 0);
    if (!y || m < 1 || m > 12) return FS.toBn(ym || '');
    return BN_MO_NAMES[m - 1] + ' ' + FS.toBn(y);
  }

  function formatMonthRangeBn(startIdx, endIdx) {
    if (startIdx > endIdx) return prettyYmBn(idxToYm(startIdx));
    if (startIdx === endIdx) return prettyYmBn(idxToYm(startIdx));
    var sy = Math.floor(startIdx / 12), sm = (startIdx % 12);
    var ey = Math.floor(endIdx / 12), em = (endIdx % 12);
    if (sy === ey) return BN_MO_NAMES[sm] + '–' + BN_MO_NAMES[em] + ' ' + FS.toBn(sy);
    return BN_MO_NAMES[sm] + ' ' + FS.toBn(sy) + ' – ' + BN_MO_NAMES[em] + ' ' + FS.toBn(ey);
  }

  function parseMemberConfig(member) {
    var cfg = {};
    try { cfg = JSON.parse(String((member && member.config_json) || '{}')); } catch (e) {}
    return {
      legacy_deposit: Math.max(0, Number(cfg.legacy_deposit || 0)),
      initial_onetime: Math.max(0, Number(cfg.initial_onetime || 0)),
      start_month: cfg.start_month ? FS.normalizePeriod(cfg.start_month) : '',
      monthly_rate: Number(cfg.monthly_rate || 0),
      rate_history: Array.isArray(cfg.rate_history) ? cfg.rate_history : []
    };
  }

  FS.SmartPay = {
    parseConfig: parseMemberConfig,

    getRateForMonth: function(state, member, ym) {
      var cfg = parseMemberConfig(member);
      var target = FS.normalizePeriod(ym || FS.curPeriod());
      var hist = cfg.rate_history.slice().sort(function(a, b) {
        return String(a.from || '').localeCompare(String(b.from || ''));
      });
      var chosen = 0;
      hist.forEach(function(h) {
        if (FS.normalizePeriod(h.from) <= target && Number(h.rate) > 0) {
          chosen = Number(h.rate);
        }
      });
      if (chosen > 0) return chosen;
      if (cfg.monthly_rate > 0) return cfg.monthly_rate;
      var defInst = Number((state.settings || {}).installment_amount || 500);
      return Math.max(1, Number((member && member.shares) || 1)) * defInst;
    },

    prettyYmBn: prettyYmBn,

    computeMemberStatus: function(state, member, upToYm) {
      if (!member) {
        return {
          startMonth: FS.curPeriod(), monthsElapsed: 0, currentRate: 0,
          initialDepositRequired: 0, initialDepositPaid: 0, initialShortfall: 0,
          totalPrincipal: 0, legacyDeposit: 0, onetimeCapital: 0, netInstallmentPaid: 0,
          dueMonths: 0, dueAmount: 0, advanceMonths: 0, advanceAmount: 0,
          partialBalanceAmount: 0, remainingToCompletePartial: 0,
          completedMonthsCount: 0, nextUnpaidIdx: ymToIdx(FS.curPeriod()),
          paidThroughLabel: 'এখনো পরিশোধ হয়নি', effectiveShares: 1
        };
      }
      var cfg = parseMemberConfig(member);
      var st = state.settings || {};
      var targetYm = FS.normalizePeriod(upToYm || FS.curPeriod());
      var targetIdx = ymToIdx(targetYm);
      var currentRate = FS.SmartPay.getRateForMonth(state, member, targetYm);
      var shares = Math.max(1, Number(member.shares || 1));

      // Initial Deposit requirement: member override OR (shares * somity initial_deposit_per_share)
      var somInitPerShare = Math.max(0, Number(st.initial_deposit_per_share || 0));
      var initialDepositRequired = cfg.initial_onetime > 0 ? cfg.initial_onetime : (shares * somInitPerShare);

      var ledger = (state.ledger || []).filter(function(t) {
        return t.member_id === member.member_id && String(t.is_voided) !== 'yes';
      });

      var monthlyPoolPaid = 0;
      var onetimeCapital = 0;
      var withdrawn = 0;
      var earliestTxYm = '';

      ledger.forEach(function(t) {
        var amt = Number(t.amount || 0);
        if (t.type === 'installment' || t.type === 'deposit') {
          monthlyPoolPaid += amt;
          var tp = FS.normalizePeriod(t.period);
          if (tp && (!earliestTxYm || tp < earliestTxYm)) earliestTxYm = tp;
        } else if (t.type === 'onetime_capital') {
          onetimeCapital += amt;
        } else if (t.type === 'withdraw') {
          withdrawn += amt;
        }
      });

      // Start Month precedence: Member override -> Somity start_month -> earliest ledger tx -> current month
      var startYm = cfg.start_month || (st.start_month ? FS.normalizePeriod(st.start_month) : '') || earliestTxYm || targetYm;
      var startIdx = ymToIdx(startYm);
      if (startIdx > targetIdx) startIdx = targetIdx;

      // Sum expected monthly installments across rate history from startMonth..targetMonth
      var expectedTotal = 0;
      var monthsElapsed = (targetIdx - startIdx) + 1;
      for (var i = startIdx; i <= targetIdx; i++) {
        expectedTotal += FS.SmartPay.getRateForMonth(state, member, idxToYm(i));
      }

      // Gross deposit pool reconciles Initial Deposit FIRST (supports paying initial deposit upfront OR later!)
      var grossDeposit = Math.max(0, cfg.legacy_deposit + monthlyPoolPaid + onetimeCapital - withdrawn);
      var initialDepositPaid = Math.min(grossDeposit, initialDepositRequired);
      var initialShortfall = Math.max(0, initialDepositRequired - grossDeposit);
      var netInstallmentPaid = Math.max(0, grossDeposit - initialDepositRequired);

      var diff = netInstallmentPaid - expectedTotal;
      var dueAmount = 0;
      var advanceAmount = 0;
      if (initialShortfall > 0) {
        dueAmount = initialShortfall + expectedTotal;
      } else if (diff < 0) {
        dueAmount = Math.abs(diff);
      } else if (diff > 0) {
        advanceAmount = diff;
      }

      // Walk month-by-month across rate history to find EXACT paid-through month + partial remainder!
      var rem = netInstallmentPaid;
      var scanIdx = startIdx;
      var completedMonthsCount = 0;
      var guard = 0;
      while (rem > 0 && guard < 360) {
        var mr = FS.SmartPay.getRateForMonth(state, member, idxToYm(scanIdx));
        if (mr <= 0) break;
        if (rem >= mr) {
          rem -= mr;
          scanIdx++;
          completedMonthsCount++;
        } else {
          break;
        }
        guard++;
      }

      var nextUnpaidIdx = scanIdx;
      var partialBalanceAmount = Math.round(rem);
      var nextRate = FS.SmartPay.getRateForMonth(state, member, idxToYm(nextUnpaidIdx)) || currentRate;
      var remainingToCompletePartial = partialBalanceAmount > 0 ? Math.max(0, Math.round(nextRate - partialBalanceAmount)) : 0;

      var paidThroughLabel = completedMonthsCount > 0
        ? formatMonthRangeBn(startIdx, startIdx + completedMonthsCount - 1)
        : (initialDepositPaid > 0 && initialShortfall === 0 ? 'প্রাথমিক জমা পরিশোধিত' : 'এখনো মাস পূর্ণ হয়নি');

      var dueMonths = currentRate > 0 ? Math.round((dueAmount / currentRate) * 10) / 10 : 0;
      var advanceMonths = currentRate > 0 ? Math.floor(advanceAmount / currentRate) : 0;

      var effectiveShares = shares;
      if (st.auto_decimal_shares) {
        var unitVal = Math.max(10, Number(st.share_unit_value || st.installment_amount || 100000));
        effectiveShares = Number((grossDeposit / unitVal).toFixed(4));
      }

      return {
        startMonth: startYm,
        monthsElapsed: monthsElapsed,
        currentRate: currentRate,
        initialDepositRequired: Math.round(initialDepositRequired),
        initialDepositPaid: Math.round(initialDepositPaid),
        initialShortfall: Math.round(initialShortfall),
        legacyDeposit: cfg.legacy_deposit,
        onetimeCapital: onetimeCapital,
        monthlyPoolPaid: monthlyPoolPaid,
        netInstallmentPaid: Math.round(netInstallmentPaid),
        totalPrincipal: Math.round(grossDeposit),
        expectedTotal: Math.round(expectedTotal),
        dueAmount: Math.round(dueAmount),
        dueMonths: dueMonths,
        advanceAmount: Math.round(advanceAmount),
        advanceMonths: advanceMonths,
        partialBalanceAmount: partialBalanceAmount,
        remainingToCompletePartial: remainingToCompletePartial,
        completedMonthsCount: completedMonthsCount,
        nextUnpaidIdx: nextUnpaidIdx,
        paidThroughLabel: paidThroughLabel,
        effectiveShares: effectiveShares
      };
    },

    simulatePayment: function(state, member, amount) {
      var amt = Math.max(0, Math.round(Number(amount || 0)));
      var st = FS.SmartPay.computeMemberStatus(state, member);
      var rate = Math.max(1, st.currentRate || 500);
      if (amt <= 0) return 'টাকার অঙ্ক লিখলে কোন মাসের কিস্তি, বকেয়া ও অগ্রিমের পূর্ণ হিসাব দেখাবে।';

      var parts = [];
      // 1. Reconcile initial deposit shortfall FIRST
      var initCov = Math.min(amt, st.initialShortfall);
      var remInit = Math.max(0, st.initialShortfall - initCov);
      var amtForInst = Math.max(0, amt - initCov);
      if (initCov > 0) {
        parts.push('প্রাথমিক জমায় যুক্ত: ' + FS.taka(initCov) + (remInit > 0 ? (' (আরও বাকি ' + FS.taka(remInit) + ')') : ' (সম্পূর্ণ ✓)'));
      }

      // 2. Walk rate history from nextUnpaidIdx combining previous partial credit + incoming installment money
      var prevPartial = st.partialBalanceAmount || 0;
      var pool = prevPartial + amtForInst;
      var scanIdx = st.nextUnpaidIdx;
      var completed = 0;
      var guard = 0;
      while (pool > 0 && guard < 360) {
        var stepR = FS.SmartPay.getRateForMonth(state, member, idxToYm(scanIdx)) || rate;
        if (stepR <= 0) break;
        if (pool >= stepR) {
          pool -= stepR;
          scanIdx++;
          completed++;
        } else {
          break;
        }
        guard++;
      }
      var newPartial = Math.round(pool);
      var nextStepRate = FS.SmartPay.getRateForMonth(state, member, idxToYm(scanIdx)) || rate;
      var needForNext = newPartial > 0 ? Math.max(0, Math.round(nextStepRate - newPartial)) : 0;

      if (completed > 0) {
        var rangeTxt = formatMonthRangeBn(st.nextUnpaidIdx, st.nextUnpaidIdx + completed - 1);
        parts.push('পরিশোধিত মাস: ' + rangeTxt + ' (' + FS.toBn(completed) + ' মাস)');
      }
      if (newPartial > 0) {
        parts.push(prettyYmBn(idxToYm(scanIdx)) + '-এ আংশিক ' + FS.taka(newPartial) + ' (মাস পূরণে বাকি ' + FS.taka(needForNext) + ')');
      }

      var remDue = Math.max(0, st.dueAmount - amt);
      var advAdded = Math.max(0, amt - st.dueAmount);
      if (remDue > 0) {
        parts.push('মোট বকেয়া থাকবে: ' + FS.taka(remDue));
      } else if (advAdded > 0) {
        var advM = Math.floor(advAdded / rate);
        parts.push('মোট অগ্রিম: ' + FS.taka(advAdded) + (advM > 0 ? (' (' + FS.toBn(advM) + ' মাস)') : ''));
      } else {
        parts.push('হিসাব সম্পূর্ণ হালনাগাদ ✓');
      }
      return parts.join(' • ');
    },

    getHighDueList: function(state) {
      var active = (state.members || []).filter(function(m) { return m.status === 'active'; });
      return active.map(function(m) {
        var st = FS.SmartPay.computeMemberStatus(state, m);
        return { member: m, status: st };
      }).filter(function(x) { return x.status.dueAmount > 0; })
        .sort(function(a, b) { return b.status.dueAmount - a.status.dueAmount; });
    },

    /* ==================== 1. MEMBER SELF PAYMENT REQUEST MODAL ==================== */
    openSelfPayModal: function(state) {
      var session = FS.Auth.getSession();
      var uid = session && session.user ? session.user.user_id : '';
      var myMem = (state.members || []).find(function(m) { return m.user_id === uid && m.status === 'active'; });
      if (!myMem) return FS.UI.toast('আপনার সক্রিয় সদস্য প্রোফাইল পাওয়া যায়নি');

      var myStatus = FS.SmartPay.computeMemberStatus(state, myMem);
      var channels = (state.payment_channels || []).filter(function(c) { return c.status !== 'disabled'; });
      var myReqs = (state.payment_requests || []).filter(function(r) { return r.user_id === uid; }).slice().reverse().slice(0, 6);
      var screenshotData = '';

      var channelsHtml = channels.length ? channels.map(function(ch) {
        return '<div class="pay-channel-card row-between">' +
          '<div>' +
            '<strong>' + FS.esc(ch.title) + '</strong> <span class="badge">' + FS.esc(ch.account_type || ch.category) + '</span>' +
            '<div style="font-weight:700;font-size:14px;color:var(--accent-blue);margin-top:2px;">' + FS.esc(ch.account_no) + '</div>' +
            (ch.holder_name ? '<div class="muted">' + FS.esc(ch.holder_name) + (ch.branch ? ' • ' + FS.esc(ch.branch) : '') + (ch.routing_no ? ' • Routing: ' + FS.esc(ch.routing_no) : '') + '</div>' : '') +
          '</div>' +
          '<button type="button" class="btn btn-sm btn-gold" data-copy-acc="' + FS.esc(ch.account_no) + '">কপি</button>' +
        '</div>';
      }).join('') : '<div class="neo-inset muted">সমিতির অ্যাডমিন এখনো বিকাশ/ব্যাংক নম্বর যুক্ত করেননি। নিচে "সেম-ব্যাংক রিকোয়েস্ট" পাঠাতে পারেন।</div>';

      var reqsHtml = myReqs.length ? (
        '<div style="margin-top:14px;"><div class="field-lbl">আমার সাম্প্রতিক রিকোয়েস্ট (' + FS.toBn(myReqs.length) + ')</div>' +
        myReqs.map(function(r) {
          var bCls = r.status === 'approved' ? 'badge-green' : (r.status === 'rejected' ? 'badge-coral' : 'badge-blue');
          var bLbl = r.status === 'approved' ? 'অনুমোদিত ✓' : (r.status === 'rejected' ? 'বাতিল' : 'পেন্ডিং');
          return '<div class="neo-inset row-between" style="margin-bottom:6px;font-size:12px;">' +
            '<div><strong>' + FS.taka(r.amount) + '</strong> (' + FS.esc(FS.WALLET_LABELS[r.method] || r.method) + ')' +
            '<div class="muted">' + FS.formatDateBn(r.created_at) + (r.trx_id ? ' • Trx: ' + FS.esc(r.trx_id) : '') + (r.admin_note ? ' • ' + FS.esc(r.admin_note) : '') + '</div></div>' +
            '<span class="badge ' + bCls + '">' + bLbl + '</span>' +
          '</div>';
        }).join('') + '</div>'
      ) : '';

      var defAmt = myStatus.dueAmount > 0 ? Math.min(myStatus.dueAmount, myStatus.currentRate) : myStatus.currentRate;

      FS.UI.openModal('সেল্ফ পেমেন্ট রিকোয়েস্ট পাঠান',
        '<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
          '<div class="row-between"><span>শুরুর মাস ও হার:</span><strong>' + FS.esc(prettyYmBn(myStatus.startMonth)) + ' • ' + FS.taka(myStatus.currentRate) + '/মাস</strong></div>' +
          (myStatus.initialDepositRequired > 0
            ? '<div class="row-between" style="margin-top:3px;"><span>প্রাথমিক জমা:</span><strong>' + FS.taka(myStatus.initialDepositPaid) + ' / ' + FS.taka(myStatus.initialDepositRequired) + (myStatus.initialShortfall > 0 ? (' (বাকি ' + FS.taka(myStatus.initialShortfall) + ')') : ' ✓') + '</strong></div>'
            : '') +
          '<div class="row-between" style="margin-top:3px;"><span>পরিশোধিত মাস:</span><strong>' + FS.esc(myStatus.paidThroughLabel) + '</strong></div>' +
          '<div class="row-between" style="margin-top:3px;"><span>বকেয়া / অগ্রিম:</span><strong style="color:' + (myStatus.dueAmount > 0 ? 'var(--accent)' : 'var(--accent-green)') + ';">' +
            (myStatus.dueAmount > 0 ? ('বকেয়া ' + FS.taka(myStatus.dueAmount) + ' (' + FS.toBn(myStatus.dueMonths) + ' মাস)') : (myStatus.advanceAmount > 0 ? ('অগ্রিম ' + FS.taka(myStatus.advanceAmount) + ' (' + FS.toBn(myStatus.advanceMonths) + ' মাস)') : 'হালনাগাদ ✓')) +
          '</strong></div>' +
          (myStatus.partialBalanceAmount > 0 ? '<div class="muted" style="margin-top:3px;">আংশিক জমা: ' + FS.taka(myStatus.partialBalanceAmount) + ' (মাস পূরণে আরও ' + FS.taka(myStatus.remainingToCompletePartial) + ' বাকি)</div>' : '') +
        '</div>' +
        '<div class="row-between"><label class="field-lbl" style="margin:0;">সমিতির পেমেন্ট নম্বরসমূহ</label><button type="button" id="btn-same-bank-open" class="btn btn-sm">+ সেম-ব্যাংক চান?</button></div>' +
        '<div style="margin-top:6px;">' + channelsHtml + '</div>' +
        '<div id="same-bank-box" class="neo-inset hidden" style="margin-top:8px;">' +
          '<label class="field-lbl" style="margin-top:0;">আপনার পছন্দের ব্যাংকের নাম লিখুন</label>' +
          '<input id="sb-bank-name" class="neo-input" placeholder="যেমন: ইসলামী ব্যাংক / ডাচ-বাংলা ব্যাংক" />' +
          '<button type="button" id="btn-sb-send" class="btn btn-sm btn-blue" style="width:100%;margin-top:8px;">সেম-ব্যাংক অনুরোধ পাঠান</button>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">জমার ধরন</label>' +
            '<select id="sp-type" class="neo-select">' +
              '<option value="installment">মাসিক কিস্তি</option>' +
              '<option value="onetime_capital">এককালীন মূলধন</option>' +
              '<option value="deposit">সাধারণ সঞ্চয়</option>' +
              '<option value="loan_repay">ঋণের কিস্তি</option>' +
            '</select></div>' +
          '<div><label class="field-lbl">মাধ্যম</label>' +
            '<select id="sp-method" class="neo-select">' +
              '<option value="bkash">বিকাশ (bKash)</option>' +
              '<option value="nagad">নগদ (Nagad)</option>' +
              '<option value="bank">ব্যাংক (Bank)</option>' +
              '<option value="cash">নগদ হাতে (Cash)</option>' +
            '</select></div>' +
        '</div>' +
        '<label class="field-lbl">টাকার পরিমাণ (৳)</label>' +
        '<input id="sp-amt" type="number" class="neo-input" value="' + defAmt + '" />' +
        '<div class="quick-pay-chips">' +
          '<button type="button" class="chip-btn" data-qchip="' + myStatus.currentRate + '">১ মাস (' + FS.taka(myStatus.currentRate) + ')</button>' +
          (myStatus.dueAmount > myStatus.currentRate ? '<button type="button" class="chip-btn" data-qchip="' + myStatus.dueAmount + '">সব বকেয়া (' + FS.taka(myStatus.dueAmount) + ')</button>' : '') +
          '<button type="button" class="chip-btn" data-qchip="' + (myStatus.currentRate * 2) + '">২ মাস (' + FS.taka(myStatus.currentRate * 2) + ')</button>' +
        '</div>' +
        '<div id="sp-sim-box" class="pay-sim-box"></div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">মাস / পিরিয়ড</label><input id="sp-period" type="month" class="neo-input" value="' + FS.curPeriod() + '" /></div>' +
          '<div><label class="field-lbl">TrxID / রেফারেন্স</label>' +
            '<div class="row-gap" style="gap:5px;flex-wrap:nowrap;">' +
              '<input id="sp-trx" class="neo-input" placeholder="TrxID" />' +
              '<button type="button" id="btn-paste-trx" class="btn btn-sm" style="padding:10px 9px;">পেস্ট</button>' +
            '</div></div>' +
        '</div>' +
        '<label class="field-lbl">পেমেন্ট স্ক্রিনশট (ঐচ্ছিক, অটো কমপ্রেস হবে)</label>' +
        '<input id="sp-shot" type="file" accept="image/*" class="neo-input" />' +
        '<img id="sp-shot-prev" class="screenshot-thumb hidden" alt="" />' +
        '<label class="field-lbl">নোট (ঐচ্ছিক)</label>' +
        '<input id="sp-note" class="neo-input" placeholder="প্রয়োজনে বাড়তি তথ্য লিখুন" />' +
        '<button id="btn-sp-submit" class="btn btn-coral" style="width:100%;margin-top:14px;">পেমেন্ট রিকোয়েস্ট পাঠান</button>' +
        reqsHtml,
        function(root) {
          function updSim() {
            var val = Number(document.getElementById('sp-amt').value || 0);
            var t = document.getElementById('sp-type').value;
            var box = document.getElementById('sp-sim-box');
            if (t === 'onetime_capital') {
              box.textContent = 'এককালীন মূলধন ' + FS.taka(val) + ' সরাসরি আপনার মূলধন ও শেয়ারে যুক্ত হবে (মাসিক কিস্তির সাথে সমন্বয় হবে না)।';
            } else {
              box.textContent = FS.SmartPay.simulatePayment(state, myMem, val);
            }
          }
          document.getElementById('sp-amt').oninput = updSim;
          document.getElementById('sp-type').onchange = updSim;
          updSim();

          root.querySelectorAll('[data-qchip]').forEach(function(b) {
            b.onclick = function() {
              document.getElementById('sp-amt').value = b.getAttribute('data-qchip');
              updSim();
            };
          });
          root.querySelectorAll('[data-copy-acc]').forEach(function(b) {
            b.onclick = function() {
              var num = b.getAttribute('data-copy-acc');
              if (navigator.clipboard) navigator.clipboard.writeText(num).then(function() { FS.UI.toast('নম্বর কপি হয়েছে: ' + num); });
              else FS.UI.toast('নম্বর: ' + num);
            };
          });

          document.getElementById('btn-same-bank-open').onclick = function() {
            document.getElementById('same-bank-box').classList.toggle('hidden');
          };
          document.getElementById('btn-sb-send').onclick = async function() {
            var bn = document.getElementById('sb-bank-name').value.trim();
            if (!bn) return FS.UI.toast('ব্যাংকের নাম লিখুন');
            var r = await FS.Api.call('bank_req_submit', { somity_id: FS.App.activeSomityId, bank_name: bn });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) document.getElementById('same-bank-box').classList.add('hidden');
          };

          document.getElementById('btn-paste-trx').onclick = function() {
            if (navigator.clipboard && navigator.clipboard.readText) {
              navigator.clipboard.readText().then(function(txt) {
                document.getElementById('sp-trx').value = String(txt || '').trim().slice(0, 80);
                FS.UI.toast('TrxID পেস্ট হয়েছে');
              }).catch(function() { FS.UI.toast('ক্লিপবোর্ড পড়া যায়নি, হাতে পেস্ট করুন'); });
            }
          };

          document.getElementById('sp-shot').onchange = async function(e) {
            var f = e.target.files && e.target.files[0];
            if (!f) return;
            screenshotData = await FS.UI.compressImageFile(f, 340);
            var prev = document.getElementById('sp-shot-prev');
            prev.src = screenshotData;
            prev.classList.remove('hidden');
            FS.UI.toast('স্ক্রিনশট কমপ্রেস ও সংযুক্ত হয়েছে');
          };

          document.getElementById('btn-sp-submit').onclick = async function() {
            var amt = Number(document.getElementById('sp-amt').value || 0);
            if (amt <= 0) return FS.UI.toast('সঠিক টাকার অঙ্ক দিন');
            var btn = document.getElementById('btn-sp-submit');
            btn.disabled = true; btn.textContent = 'পাঠানো হচ্ছে...';
            var r = await FS.Api.call('pay_req_submit', {
              somity_id: FS.App.activeSomityId,
              amount: amt,
              method: document.getElementById('sp-method').value,
              tx_type: document.getElementById('sp-type').value,
              period: document.getElementById('sp-period').value || FS.curPeriod(),
              trx_id: document.getElementById('sp-trx').value.trim(),
              screenshot_url: screenshotData,
              note: document.getElementById('sp-note').value.trim()
            });
            btn.disabled = false; btn.textContent = 'পেমেন্ট রিকোয়েস্ট পাঠান';
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
      );
    },

    /* ==================== 2. ADMIN PENDING PAYMENT REQUESTS APPROVAL QUEUE ==================== */
    openAdminPayRequestsModal: function(state) {
      var all = (state.payment_requests || []).slice().reverse();
      var pending = all.filter(function(r) { return r.status === 'pending'; });
      var processed = all.filter(function(r) { return r.status !== 'pending'; }).slice(0, 12);

      var pendHtml = pending.length ? pending.map(function(r) {
        return '<div class="neo-card" style="border:1.5px solid rgba(250,82,56,0.35);">' +
          '<div class="row-between">' +
            '<div><strong>' + FS.esc(r.member_name) + ' <span class="muted">#' + FS.esc(FS.padMemberNo(r.member_no)) + '</span></strong>' +
            '<div class="muted">' + FS.esc(FS.TX_TYPE_LABELS[r.tx_type] || r.tx_type) + ' • ' + FS.toBn(r.period) + ' • ' + FS.esc(FS.WALLET_LABELS[r.method] || r.method) + '</div></div>' +
            '<strong style="font-size:16px;color:var(--accent-green);">' + FS.taka(r.amount) + '</strong>' +
          '</div>' +
          (r.trx_id ? '<div class="neo-inset" style="margin-top:6px;padding:7px 10px;font-size:12px;">TrxID: <strong>' + FS.esc(r.trx_id) + '</strong></div>' : '') +
          (r.note ? '<div class="muted" style="margin-top:4px;">নোট: ' + FS.esc(r.note) + '</div>' : '') +
          (r.screenshot_url ? '<div style="text-align:center;"><img src="' + FS.esc(r.screenshot_url) + '" class="screenshot-thumb" alt="স্ক্রিনশট" /></div>' : '') +
          '<div class="grid-2" style="margin-top:10px;">' +
            '<button class="btn btn-sm btn-green" data-pr-act="approve" data-pr-id="' + FS.esc(r.req_id) + '">✓ অনুমোদন (লেজারে যোগ)</button>' +
            '<button class="btn btn-sm btn-danger" data-pr-act="reject" data-pr-id="' + FS.esc(r.req_id) + '">✕ বাতিল</button>' +
          '</div>' +
        '</div>';
      }).join('') : '<div class="neo-inset muted-center">কোনো পেন্ডিং পেমেন্ট রিকোয়েস্ট নেই ✓</div>';

      var histHtml = processed.length ? (
        '<div class="field-lbl" style="margin-top:14px;">সাম্প্রতিক প্রসেসকৃত রিকোয়েস্ট</div>' +
        processed.map(function(r) {
          return '<div class="neo-inset row-between" style="margin-bottom:6px;font-size:12px;">' +
            '<div><strong>' + FS.esc(r.member_name) + '</strong> • ' + FS.taka(r.amount) +
            '<div class="muted">' + FS.formatDateBn(r.updated_at || r.created_at) + ' • ' + FS.esc(r.reviewed_by || '') + '</div></div>' +
            '<span class="badge ' + (r.status === 'approved' ? 'badge-green' : 'badge-coral') + '">' + (r.status === 'approved' ? 'অনুমোদিত' : 'বাতিল') + '</span>' +
          '</div>';
        }).join('')
      ) : '';

      FS.UI.openModal('সেল্ফ পেমেন্ট রিকোয়েস্ট অনুমোদন (' + FS.toBn(pending.length) + ' পেন্ডিং)',
        pendHtml + histHtml,
        function(root) {
          root.querySelectorAll('[data-pr-act]').forEach(function(btn) {
            btn.onclick = async function() {
              var act = btn.getAttribute('data-pr-act');
              var id = btn.getAttribute('data-pr-id');
              btn.disabled = true;
              var res = await FS.Api.call('pay_req_review', {
                somity_id: FS.App.activeSomityId,
                req_id: id,
                decision: act,
                admin_note: act === 'approve' ? 'যাচাইকৃত ও অনুমোদিত' : 'TrxID/তথ্য মেলেনি'
              });
              FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
              if (res.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
              else btn.disabled = false;
            };
          });
        }
      );
    },

    /* ==================== 3. ADMIN PAYMENT CHANNELS & SAME-BANK REQUESTS ==================== */
    openAdminPayChannelsModal: function(state) {
      var channels = state.payment_channels || [];
      var bankReqs = (state.bank_requests || []).filter(function(b) { return b.status === 'pending'; });

      var chHtml = channels.length ? channels.map(function(c) {
        return '<div class="pay-channel-card row-between">' +
          '<div><strong>' + FS.esc(c.title) + '</strong> <span class="badge">' + FS.esc(c.category) + '</span>' +
          '<div class="muted">' + FS.esc(c.account_no) + (c.holder_name ? ' • ' + FS.esc(c.holder_name) : '') + '</div></div>' +
          '<button class="btn btn-sm btn-danger" data-del-ch="' + FS.esc(c.channel_id) + '">মুছুন</button>' +
        '</div>';
      }).join('') : '<div class="neo-inset muted-center">এখনো কোনো পেমেন্ট চ্যানেল যোগ করা হয়নি।</div>';

      var brHtml = bankReqs.length ? (
        '<div class="field-lbl" style="margin-top:12px;">সদস্যদের সেম-ব্যাংক অনুরোধ (' + FS.toBn(bankReqs.length) + ')</div>' +
        bankReqs.map(function(b) {
          return '<div class="neo-inset row-between" style="margin-bottom:6px;font-size:12px;">' +
            '<div><strong>' + FS.esc(b.bank_name) + '</strong><div class="muted">অনুরোধকারী: ' + FS.esc(b.member_name) + '</div></div>' +
            '<button class="btn btn-sm btn-green" data-br-done="' + FS.esc(b.breq_id) + '">সম্পন্ন</button>' +
          '</div>';
        }).join('')
      ) : '';

      FS.UI.openModal('সমিতির পেমেন্ট চ্যানেল (বিকাশ / নগদ / ব্যাংক)',
        chHtml + brHtml +
        '<hr style="border:none;border-top:1px solid rgba(148,163,184,0.25);margin:14px 0;" />' +
        '<div style="font-weight:700;margin-bottom:6px;">নতুন চ্যানেল যোগ করুন</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">ধরন</label><select id="pc-cat" class="neo-select"><option value="MOBILE">মোবাইল ব্যাংকিং</option><option value="BANK">ব্যাংক অ্যাকাউন্ট</option></select></div>' +
          '<div><label class="field-lbl">নাম *</label><input id="pc-title" class="neo-input" placeholder="bKash / ইসলামী ব্যাংক" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">অ্যাকাউন্ট / মোবাইল নং *</label><input id="pc-acc" class="neo-input" placeholder="01XXXXXXXXX / A/C No" /></div>' +
          '<div><label class="field-lbl">অ্যাকাউন্ট টাইপ</label><input id="pc-type" class="neo-input" value="Personal (Send Money)" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">অ্যাকাউন্ট হোল্ডার</label><input id="pc-holder" class="neo-input" placeholder="সমিতি / কোষাধ্যক্ষের নাম" /></div>' +
          '<div><label class="field-lbl">শাখা / রাউটিং (ঐচ্ছিক)</label><input id="pc-branch" class="neo-input" placeholder="শাখার নাম" /></div>' +
        '</div>' +
        '<button id="btn-pc-save" class="btn btn-coral" style="width:100%;margin-top:12px;">চ্যানেল সেভ করুন</button>',
        function(root) {
          document.getElementById('btn-pc-save').onclick = async function() {
            var r = await FS.Api.call('pay_channel_save', {
              somity_id: FS.App.activeSomityId,
              category: document.getElementById('pc-cat').value,
              title: document.getElementById('pc-title').value.trim(),
              account_no: document.getElementById('pc-acc').value.trim(),
              account_type: document.getElementById('pc-type').value.trim(),
              holder_name: document.getElementById('pc-holder').value.trim(),
              branch: document.getElementById('pc-branch').value.trim()
            });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
          root.querySelectorAll('[data-del-ch]').forEach(function(b) {
            b.onclick = async function() {
              var r = await FS.Api.call('pay_channel_delete', { somity_id: FS.App.activeSomityId, channel_id: b.getAttribute('data-del-ch') });
              FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            };
          });
          root.querySelectorAll('[data-br-done]').forEach(function(b) {
            b.onclick = async function() {
              var r = await FS.Api.call('bank_req_review', { somity_id: FS.App.activeSomityId, breq_id: b.getAttribute('data-br-done'), status: 'fulfilled' });
              FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            };
          });
        }
      );
    },

    /* ==================== 4. MEMBER LEGACY DEPOSIT & EFFECTIVE-MONTH RATE HISTORY ==================== */
    openRateHistoryModal: function(state, memberId) {
      var m = (state.members || []).find(function(x) { return x.member_id === memberId; });
      if (!m) return;
      var cfg = parseMemberConfig(m);
      var st = FS.SmartPay.computeMemberStatus(state, m);

      var histHtml = cfg.rate_history.length ? cfg.rate_history.map(function(h) {
        return '<div class="neo-inset row-between" style="margin-bottom:6px;font-size:12px;">' +
          '<span>কার্যকর মাস: <strong>' + FS.toBn(h.from) + '</strong></span>' +
          '<strong>' + FS.taka(h.rate) + ' / মাস</strong>' +
        '</div>';
      }).join('') : '<div class="muted">কোনো রেট পরিবর্তন হিস্ট্রি নেই (সমিতির ডিফল্ট হার চলছে)।</div>';

      FS.UI.openModal('সাবেক জমা ও মাসিক চাঁদা পরিবর্তন — ' + m.name,
        '<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
          'বর্তমান হার: <strong>' + FS.taka(st.currentRate) + '/মাস</strong> • মোট মূলধন: <strong>' + FS.taka(st.totalPrincipal) + '</strong> • অর্জিত শেয়ার: <strong>' + FS.toBn(st.effectiveShares) + '</strong>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">সাবেক জমা / Legacy (৳)</label><input id="rh-legacy" type="number" class="neo-input" value="' + cfg.legacy_deposit + '" /></div>' +
          '<div><label class="field-lbl">হিসাব শুরুর মাস</label><input id="rh-start" type="month" class="neo-input" value="' + FS.esc(cfg.start_month || st.startMonth) + '" /></div>' +
        '</div>' +
        '<hr style="border:none;border-top:1px solid rgba(148,163,184,0.25);margin:12px 0;" />' +
        '<div style="font-weight:700;margin-bottom:4px;">নতুন মাসিক চাঁদার হার কার্যকর করুন (পুরোনো মাস অপরিবর্তিত থাকবে)</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">কার্যকর মাস</label><input id="rh-from" type="month" class="neo-input" value="' + FS.curPeriod() + '" /></div>' +
          '<div><label class="field-lbl">নতুন মাসিক চাঁদা (৳)</label><input id="rh-rate" type="number" class="neo-input" placeholder="' + st.currentRate + '" /></div>' +
        '</div>' +
        '<button id="btn-rh-save" class="btn btn-coral" style="width:100%;margin-top:14px;">আপডেট সেভ করুন</button>' +
        '<div class="field-lbl" style="margin-top:14px;">চাঁদা পরিবর্তনের ইতিহাস</div>' + histHtml,
        function() {
          document.getElementById('btn-rh-save').onclick = async function() {
            var newRateVal = Number(document.getElementById('rh-rate').value || 0);
            var payload = {
              somity_id: FS.App.activeSomityId,
              member_id: memberId,
              legacy_deposit: Math.max(0, Number(document.getElementById('rh-legacy').value || 0)),
              start_month: document.getElementById('rh-start').value || st.startMonth
            };
            if (newRateVal > 0) {
              payload.add_rate_change = {
                from: document.getElementById('rh-from').value || FS.curPeriod(),
                rate: newRateVal,
                shares: m.shares || 1
              };
            }
            var r = await FS.Api.call('member_rate_update', payload);
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
      );
    }
  };
})(window);


/* === MODULE: modules/kyc-idcard/index.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  function parseKyc(member) {
    var k = {};
    var nom = {};
    try { k = JSON.parse(String((member && member.kyc_json) || '{}')); } catch (e) {}
    try { nom = JSON.parse(String((member && member.nominee_json) || '{}')); } catch (e) {}
    return {
      nid: k.nid || '',
      father_name: k.father_name || '',
      dob: k.dob || '',
      profession: k.profession || '',
      address: k.address || (member && member.area) || '',
      nominee_name: k.nominee_name || nom.name || '',
      nominee_relation: k.nominee_relation || nom.relation || '',
      nominee_nid: k.nominee_nid || '',
      nominee_phone: k.nominee_phone || nom.phone || '',
      nominee_percent: k.nominee_percent !== undefined ? Number(k.nominee_percent) : 100,
      verified: !!k.verified
    };
  }

  function loadImg(src) {
    return new Promise(function(resolve) {
      if (!src) return resolve(null);
      var img = new Image();
      img.onload = function() { resolve(img); };
      img.onerror = function() { resolve(null); };
      img.src = src;
    });
  }

  FS.KycIdCard = {
    parseKyc: parseKyc,

    openKycModal: function(state, memberId) {
      var m = (state.members || []).find(function(x) { return x.member_id === memberId; });
      if (!m) return;
      var k = parseKyc(m);
      var isAdmin = ['owner', 'admin'].indexOf(state.role) !== -1;

      FS.UI.openModal('পূর্ণাঙ্গ KYC ও নমিনি — ' + m.name,
        '<div class="grid-2">' +
          '<div><label class="field-lbl">সদস্যের NID নম্বর</label><input id="ky-nid" class="neo-input" value="' + FS.esc(k.nid) + '" placeholder="জাতীয় পরিচয়পত্র নং" /></div>' +
          '<div><label class="field-lbl">জন্ম তারিখ</label><input id="ky-dob" type="date" class="neo-input" value="' + FS.esc(k.dob) + '" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">পিতা / স্বামীর নাম</label><input id="ky-father" class="neo-input" value="' + FS.esc(k.father_name) + '" /></div>' +
          '<div><label class="field-lbl">পেশা / কর্মস্থল</label><input id="ky-prof" class="neo-input" value="' + FS.esc(k.profession) + '" /></div>' +
        '</div>' +
        '<label class="field-lbl">পূর্ণ স্থায়ী ঠিকানা</label>' +
        '<input id="ky-addr" class="neo-input" value="' + FS.esc(k.address) + '" />' +
        '<hr style="border:none;border-top:1px solid rgba(148,163,184,0.25);margin:12px 0;" />' +
        '<div style="font-weight:700;margin-bottom:4px;">নমিনি (Nominee) তথ্য</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">নমিনির পূর্ণ নাম</label><input id="ky-nname" class="neo-input" value="' + FS.esc(k.nominee_name) + '" /></div>' +
          '<div><label class="field-lbl">সম্পর্ক</label><input id="ky-nrel" class="neo-input" value="' + FS.esc(k.nominee_relation) + '" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">নমিনির NID / জন্ম নিবন্ধন</label><input id="ky-nnid" class="neo-input" value="' + FS.esc(k.nominee_nid) + '" /></div>' +
          '<div><label class="field-lbl">নমিনির মোবাইল</label><input id="ky-nphone" type="tel" class="neo-input" value="' + FS.esc(k.nominee_phone) + '" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">নমিনির অংশ (%)</label><input id="ky-npct" type="number" min="0" max="100" class="neo-input" value="' + k.nominee_percent + '" /></div>' +
          (isAdmin ? '<div style="display:flex;align-items:flex-end;padding-bottom:8px;"><label class="row-gap" style="cursor:pointer;"><input type="checkbox" id="ky-ver" ' + (k.verified ? 'checked' : '') + ' /> <span>KYC ভেরিফায়েড ✓</span></label></div>' : '<div></div>') +
        '</div>' +
        '<button id="btn-ky-save" class="btn btn-coral" style="width:100%;margin-top:14px;">KYC তথ্য সংরক্ষণ করুন</button>',
        function() {
          document.getElementById('btn-ky-save').onclick = async function() {
            var verEl = document.getElementById('ky-ver');
            var r = await FS.Api.call('member_kyc_save', {
              somity_id: FS.App.activeSomityId,
              member_id: memberId,
              kyc: {
                nid: document.getElementById('ky-nid').value.trim(),
                dob: document.getElementById('ky-dob').value.trim(),
                father_name: document.getElementById('ky-father').value.trim(),
                profession: document.getElementById('ky-prof').value.trim(),
                address: document.getElementById('ky-addr').value.trim(),
                nominee_name: document.getElementById('ky-nname').value.trim(),
                nominee_relation: document.getElementById('ky-nrel').value.trim(),
                nominee_nid: document.getElementById('ky-nnid').value.trim(),
                nominee_phone: document.getElementById('ky-nphone').value.trim(),
                nominee_percent: Number(document.getElementById('ky-npct').value || 100),
                verified: verEl ? verEl.checked : false
              }
            });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
      );
    },

    openKycDirectoryModal: function(state) {
      var active = (state.members || []).filter(function(m) { return m.status === 'active'; });
      var q = '';

      FS.UI.openModal('পূর্ণাঙ্গ KYC ও নমিনি ডিরেক্টরি (' + FS.toBn(active.length) + ')',
        '<input id="kyc-dir-q" class="neo-input" placeholder="নাম, NID বা নমিনি দিয়ে খুঁজুন..." style="margin-bottom:10px;" />' +
        '<div id="kyc-dir-list"></div>',
        function() {
          function draw() {
            var ql = q.toLowerCase();
            var list = active.filter(function(m) {
              var k = parseKyc(m);
              if (!ql) return true;
              return String(m.name).toLowerCase().indexOf(ql) !== -1 ||
                     String(k.nid).indexOf(ql) !== -1 ||
                     String(k.nominee_name).toLowerCase().indexOf(ql) !== -1;
            });
            var box = document.getElementById('kyc-dir-list');
            box.innerHTML = list.map(function(m) {
              var k = parseKyc(m);
              var complete = !!(k.nid && k.nominee_name);
              return '<div class="neo-inset" style="margin-bottom:8px;">' +
                '<div class="row-between">' +
                  '<strong>' + FS.esc(m.name) + ' <span class="muted">#' + FS.esc(FS.padMemberNo(m.member_no)) + '</span></strong>' +
                  (k.verified ? '<span class="badge badge-green">ভেরিফায়েড ✓</span>' : (complete ? '<span class="badge badge-blue">তথ্য পূর্ণ</span>' : '<span class="badge badge-coral">KYC অসম্পূর্ণ</span>')) +
                '</div>' +
                '<div class="muted" style="margin-top:3px;">NID: ' + FS.esc(k.nid || '-') + ' • পেশা: ' + FS.esc(k.profession || '-') + '</div>' +
                '<div class="muted">নমিনি: ' + FS.esc(k.nominee_name || '-') + (k.nominee_relation ? ' (' + FS.esc(k.nominee_relation) + ' • ' + FS.toBn(k.nominee_percent) + '%)' : '') + '</div>' +
                '<div class="row-gap" style="margin-top:8px;justify-content:flex-end;">' +
                  '<button class="btn btn-sm btn-blue" data-kd-edit="' + FS.esc(m.member_id) + '">KYC এডিট</button>' +
                  '<button class="btn btn-sm btn-gold" data-kd-id="' + FS.esc(m.member_id) + '">ID কার্ড</button>' +
                '</div>' +
              '</div>';
            }).join('') || '<div class="muted-center">কোনো সদস্য পাওয়া যায়নি।</div>';

            box.querySelectorAll('[data-kd-edit]').forEach(function(b) {
              b.onclick = function() { FS.KycIdCard.openKycModal(state, b.getAttribute('data-kd-edit')); };
            });
            box.querySelectorAll('[data-kd-id]').forEach(function(b) {
              b.onclick = function() { FS.KycIdCard.openIdCardModal(state, b.getAttribute('data-kd-id')); };
            });
          }
          draw();
          document.getElementById('kyc-dir-q').oninput = function(e) { q = e.target.value; draw(); };
        }
      );
    },

    openIdCardModal: function(state, memberId) {
      var m = (state.members || []).find(function(x) { return x.member_id === memberId; });
      if (!m) return;
      var st = state.settings || {};
      var k = parseKyc(m);
      var mst = FS.SmartPay ? FS.SmartPay.computeMemberStatus(state, m) : { effectiveShares: m.shares || 1, totalPrincipal: 0 };

      FS.UI.openModal('ডিজিটাল মেম্বার ID কার্ড — ' + m.name,
        '<div style="text-align:center;"><canvas id="idcard-canvas" class="idcard-canvas" width="620" height="390"></canvas></div>' +
        '<button id="btn-idcard-dl" class="btn btn-coral" style="width:100%;margin-top:12px;">' + FSIcons.svg('download', 15) + ' ID কার্ড (JPG) সেভ / শেয়ার করুন</button>',
        async function() {
          var c = document.getElementById('idcard-canvas');
          var ctx = c.getContext('2d');

          // Executive Emerald & Neo-Glass Card Background
          var bg = ctx.createLinearGradient(0, 0, 620, 390);
          bg.addColorStop(0, '#0F4C3A');
          bg.addColorStop(0.55, '#146C51');
          bg.addColorStop(1, '#0C342B');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, 620, 390);

          // Decorative Coral/Gold Top Ribbon
          var rib = ctx.createLinearGradient(0, 0, 620, 0);
          rib.addColorStop(0, '#FF8E53');
          rib.addColorStop(1, '#F59E0B');
          ctx.fillStyle = rib;
          ctx.fillRect(0, 0, 620, 12);

          // Subtle Glass Inner Panel
          ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
          ctx.fillRect(20, 26, 580, 344);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
          ctx.lineWidth = 2;
          ctx.strokeRect(20, 26, 580, 344);

          // Somity Logo + Header
          var logo = await loadImg(st.icon_data_url || './icon-192.png');
          if (logo) ctx.drawImage(logo, 38, 40, 56, 56);

          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 24px sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(String(st.name || 'ফ্রেন্ডস সমবায় সমিতি').slice(0, 30), 108, 66);
          ctx.fillStyle = '#D1FAE5';
          ctx.font = '14px sans-serif';
          ctx.fillText('ডিজিটাল সদস্য পরিচয়পত্র (MEMBER ID CARD) • কোড: ' + (st.invite_code || '-'), 108, 90);

          // Member Photo Box
          ctx.fillStyle = '#E2E8F0';
          ctx.fillRect(40, 118, 128, 148);
          var photo = await loadImg(m.photo_url);
          if (photo) {
            ctx.drawImage(photo, 40, 118, 128, 148);
          } else {
            ctx.fillStyle = '#1E293B';
            ctx.font = 'bold 54px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(String(m.name || '?').slice(0, 1), 104, 210);
          }
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 3;
          ctx.strokeRect(40, 118, 128, 148);

          // Member Details
          ctx.textAlign = 'left';
          ctx.fillStyle = '#FDE68A';
          ctx.font = 'bold 22px sans-serif';
          ctx.fillText(String(m.name || '').slice(0, 26), 192, 146);

          ctx.fillStyle = '#FFFFFF';
          ctx.font = '15px sans-serif';
          var lines = [
            'সদস্য নং: #' + FS.padMemberNo(m.member_no) + '   |   রোল: ' + (FS.ROLE_LABELS[m.role] || m.role),
            'মোবাইল: ' + FS.toBn(m.phone || '-'),
            'এলাকা / ঠিকানা: ' + String(k.address || m.area || 'সাধারণ').slice(0, 30),
            'শেয়ার: ' + FS.toBn(mst.effectiveShares) + '   |   যোগদান: ' + FS.formatDateBn(m.joined_at),
            'নমিনি: ' + (k.nominee_name ? (k.nominee_name + (k.nominee_relation ? ' (' + k.nominee_relation + ')' : '')) : 'উল্লেখ নেই')
          ];
          var ly = 180;
          lines.forEach(function(ln) {
            ctx.fillText(ln, 192, ly);
            ly += 29;
          });

          // Official Seal & Signature Footer
          var seal = await loadImg(st.seal_data_url);
          if (seal) ctx.drawImage(seal, 44, 286, 68, 68);
          var sig = await loadImg(st.signature_data_url);
          if (sig) ctx.drawImage(sig, 430, 290, 130, 46);

          ctx.fillStyle = '#D1FAE5';
          ctx.font = '13px sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText('অনুমোদিত স্বাক্ষর • ' + (st.name || 'সমিতি'), 580, 355);

          document.getElementById('btn-idcard-dl').onclick = function() {
            var dataUrl = c.toDataURL('image/jpeg', 0.92);
            var fname = 'ID_Card_' + FS.padMemberNo(m.member_no) + '.jpg';
            if (global.FriendsBridge && typeof global.FriendsBridge.shareReceiptPng === 'function') {
              global.FriendsBridge.shareReceiptPng(dataUrl, fname);
            } else {
              var a = document.createElement('a');
              a.href = dataUrl; a.download = fname; a.click();
            }
            FS.UI.toast('ডিজিটাল ID কার্ড প্রস্তুত ✓');
          };
        }
      );
    }
  };
})(window);


/* === MODULE: modules/members-policy/index.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var activeSub = 'members';
  var statusFilter = 'active';
  var searchQuery = '';

  function computeMemberBalance(state, memberId) {
    var bal = 0;
    (state.ledger || []).forEach(function(t) {
      if (t.member_id !== memberId || String(t.is_voided) === 'yes') return;
      var amt = Number(t.amount || 0);
      if (t.type === 'deposit' || t.type === 'installment' || t.type === 'onetime_capital' || t.type === 'dividend') bal += amt;
      else if (t.type === 'withdraw') bal -= amt;
    });
    return bal;
  }

  function parseNominee(raw) {
    try { return JSON.parse(raw || '{}') || {}; } catch (e) { return {}; }
  }

  function avatarHtml(m) {
    if (m.photo_url) {
      return '<img class="member-avatar" src="' + FS.esc(m.photo_url) + '" alt="" />';
    }
    var ch = String(m.name || '?').trim().slice(0, 1);
    return '<div class="member-avatar">' + FS.esc(ch) + '</div>';
  }

  FS.MembersPolicy = {
    setSubTab: function(sub) {
      activeSub = sub || 'members';
    },

    render: function(container, state) {
      var isHubUser = state.role !== 'member';
      var canApprove = FS.hasPerm(state, 'can_approve_members');
      var canPolicy = FS.hasPerm(state, 'can_manage_policy');
      var canSettings = FS.hasPerm(state, 'can_manage_settings');

      if (activeSub === 'hub' && !isHubUser) activeSub = 'members';
      if (activeSub === 'settings' && !canSettings) activeSub = isHubUser ? 'hub' : 'members';

      var pendingReqs = (state.join_requests || []).length;
      var reqBadge = (canApprove && pendingReqs > 0) ? ' (' + FS.toBn(pendingReqs) + ')' : '';

      container.innerHTML =
        '<div class="seg-tabs">' +
          (isHubUser ? '<button class="seg-tab ' + (activeSub === 'hub' ? 'active' : '') + '" data-mp="hub">' + (state.role === 'owner' ? 'হাব' : 'দায়িত্ব') + '</button>' : '') +
          '<button class="seg-tab ' + (activeSub === 'members' ? 'active' : '') + '" data-mp="members">সদস্য' + reqBadge + '</button>' +
          '<button class="seg-tab ' + (activeSub === 'policy' ? 'active' : '') + '" data-mp="policy">নীতিমালা</button>' +
          '<button class="seg-tab ' + (activeSub === 'backup' ? 'active' : '') + '" data-mp="backup">ব্যাকআপ</button>' +
          (canSettings ? '<button class="seg-tab ' + (activeSub === 'settings' ? 'active' : '') + '" data-mp="settings">সেটিংস</button>' : '') +
        '</div>' +
        '<div id="mp-slot"></div>';

      container.querySelectorAll('[data-mp]').forEach(function(b) {
        b.onclick = function() {
          activeSub = b.getAttribute('data-mp');
          FS.MembersPolicy.render(container, state);
        };
      });

      var slot = document.getElementById('mp-slot');
      if (activeSub === 'hub' && FS.AdminHub) FS.AdminHub.render(slot, state);
      else if (activeSub === 'members') renderMembers(slot, state, canApprove);
      else if (activeSub === 'policy') renderPolicy(slot, state, canPolicy);
      else if (activeSub === 'backup') {
        if (FS.Reports && typeof FS.Reports.renderBackupPanel === 'function') {
          FS.Reports.renderBackupPanel(slot, state);
        } else {
          renderBackupPreview(slot, state);
        }
      } else {
        renderSettings(slot, state);
      }
    }
  };

  /* ==================== 1. MEMBERS, RBAC, JOIN APPROVALS, SHADOW LINK & PASSBOOK ==================== */
  function renderMembers(slot, state, isAdmin) {
    var allMembers = state.members || [];
    var activeCount = allMembers.filter(function(m) { return m.status === 'active'; }).length;
    var offlineCount = allMembers.filter(function(m) { return m.status === 'active' && !m.user_id; }).length;
    var leftCount = allMembers.filter(function(m) { return m.status !== 'active'; }).length;
    var reqs = state.join_requests || [];
    var inviteCode = (state.settings && state.settings.invite_code) || '-';

    var html =
      '<div class="glass-card row-between" style="padding:12px 14px;">' +
        '<div>' +
          '<div class="muted">সমিতির ইনভাইট কোড</div>' +
          '<div style="font-size:17px;font-weight:700;letter-spacing:1px;color:var(--accent);">' + FS.esc(inviteCode) + '</div>' +
        '</div>' +
        '<div class="row-gap">' +
          '<button id="btn-mp-copy" class="btn btn-sm">কপি</button>' +
          '<button id="btn-mp-share" class="btn btn-sm btn-gold">শেয়ার</button>' +
          (isAdmin ? '<button id="btn-add-shadow" class="btn btn-sm btn-coral">' + FSIcons.svg('plus', 15) + ' সদস্য যোগ</button>' : '') +
        '</div>' +
      '</div>';

    // Pending Join Requests (Owner / Admin)
    if (isAdmin && reqs.length > 0) {
      html += '<div class="neo-card" style="border:1.5px solid rgba(250,82,56,0.35);">' +
        '<div class="row-between" style="margin-bottom:8px;">' +
          '<strong>নতুন যোগদানের আবেদন (' + FS.toBn(reqs.length) + ')</strong>' +
          '<span class="badge badge-coral">অনুমোদন প্রয়োজন</span>' +
        '</div>' +
        reqs.map(function(r) {
          return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
            '<div>' +
              '<strong>' + FS.esc(r.name) + '</strong>' +
              '<div class="muted">' + FS.toBn(r.phone) + (r.note ? ' • ' + FS.esc(r.note) : '') + '</div>' +
            '</div>' +
            '<div class="row-gap" style="gap:6px;">' +
              '<button class="btn btn-sm btn-green" data-jr-ok="' + FS.esc(r.req_id) + '">অ্যাপ্রুভ</button>' +
              '<button class="btn btn-sm btn-danger" data-jr-no="' + FS.esc(r.req_id) + '">বাতিল</button>' +
            '</div>' +
          '</div>';
        }).join('') +
      '</div>';
    }

    // Search + Filter Chips
    html +=
      '<input id="mem-search" class="neo-input" value="' + FS.esc(searchQuery) + '" placeholder="নাম, মোবাইল নম্বর বা এরিয়া দিয়ে খুঁজুন..." style="margin-bottom:10px;" />' +
      '<div class="chip-bar">' +
        '<button class="chip-btn ' + (statusFilter === 'active' ? 'active' : '') + '" data-mf="active">সক্রিয় (' + FS.toBn(activeCount) + ')</button>' +
        '<button class="chip-btn ' + (statusFilter === 'offline' ? 'active' : '') + '" data-mf="offline">অফলাইন সদস্য (' + FS.toBn(offlineCount) + ')</button>' +
        '<button class="chip-btn ' + (statusFilter === 'left' ? 'active' : '') + '" data-mf="left">বিদায়ী/স্থগিত (' + FS.toBn(leftCount) + ')</button>' +
        '<button class="chip-btn ' + (statusFilter === 'all' ? 'active' : '') + '" data-mf="all">সব (' + FS.toBn(allMembers.length) + ')</button>' +
      '</div>' +
      '<div id="mem-list-box"></div>';

    slot.innerHTML = html;

    function drawList() {
      var ql = searchQuery.toLowerCase();
      var filtered = allMembers.filter(function(m) {
        if (statusFilter === 'active' && m.status !== 'active') return false;
        if (statusFilter === 'offline' && (m.status !== 'active' || !!m.user_id)) return false;
        if (statusFilter === 'left' && m.status === 'active') return false;
        if (!ql) return true;
        return String(m.name || '').toLowerCase().indexOf(ql) !== -1 ||
               String(m.phone || '').indexOf(ql) !== -1 ||
               String(m.area || '').toLowerCase().indexOf(ql) !== -1 ||
               String(m.member_no || '').indexOf(ql) !== -1;
      });

      var listBox = document.getElementById('mem-list-box');
      if (!filtered.length) {
        listBox.innerHTML = '<div class="glass-card muted-center">এই ফিল্টারে কোনো সদস্য পাওয়া যায়নি।</div>';
        return;
      }

      listBox.innerHTML = filtered.map(function(m) {
        var bal = computeMemberBalance(state, m.member_id);
        var isLeft = m.status !== 'active';
        var nom = parseNominee(m.nominee_json);
        return '<div class="neo-card" style="' + (isLeft ? 'opacity:0.68;' : '') + '">' +
          '<div class="row-between" style="align-items:flex-start;">' +
            '<div class="row-gap" style="align-items:flex-start;">' +
              avatarHtml(m) +
              '<div>' +
                '<div style="font-weight:700;font-size:15px;">' + FS.esc(m.name) + ' <span class="muted">#' + FS.esc(FS.padMemberNo(m.member_no)) + '</span></div>' +
                '<div class="muted">' + FS.toBn(m.phone) + ' • ' + FS.esc(m.area || 'সাধারণ') + ' • শেয়ার: ' + FS.toBn(m.shares || 1) + '</div>' +
                (nom.name ? '<div class="muted">নমিনি: ' + FS.esc(nom.name) + (nom.relation ? ' (' + FS.esc(nom.relation) + ')' : '') + '</div>' : '') +
                '<div class="row-gap" style="margin-top:6px;gap:5px;">' +
                  '<span class="badge badge-blue">' + FS.esc(FS.ROLE_LABELS[m.role] || m.role) + '</span>' +
                  (m.user_id ? '<span class="badge badge-green">অ্যাপ যুক্ত ✓</span>' : '<span class="badge">অফলাইন (অটো-লিংক)</span>') +
                  (m.status === 'suspended' ? '<span class="badge badge-coral">স্থগিত</span>' : '') +
                  (m.status === 'left' ? '<span class="badge badge-coral">বিদায়ী</span>' : '') +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div style="text-align:right;">' +
              '<div style="font-weight:700;font-size:15px;color:var(--accent-green);">' + FS.taka(bal) + '</div>' +
              '<div class="muted">সঞ্চয় স্থিতি</div>' +
            '</div>' +
          '</div>' +
          '<div class="row-gap" style="margin-top:10px;justify-content:flex-end;gap:6px;">' +
            '<a class="btn btn-sm" href="tel:' + FS.esc(m.phone) + '" style="text-decoration:none;">' + FSIcons.svg('phone', 13) + ' কল</a>' +
            '<button class="btn btn-sm btn-blue" data-passbook="' + FS.esc(m.member_id) + '">পাসবই</button>' +
            '<button class="btn btn-sm" data-idcard="' + FS.esc(m.member_id) + '">ID কার্ড</button>' +
            '<button class="btn btn-sm" data-kyc="' + FS.esc(m.member_id) + '">KYC</button>' +
            (isAdmin ? '<button class="btn btn-sm" data-rate="' + FS.esc(m.member_id) + '">রেট</button>' : '') +
            (isAdmin ? '<button class="btn btn-sm btn-gold" data-edit-mem="' + FS.esc(m.member_id) + '">ম্যানেজ</button>' : '') +
          '</div>' +
        '</div>';
      }).join('');

      listBox.querySelectorAll('[data-passbook]').forEach(function(b) {
        b.onclick = function() { openDigitalPassbook(state, b.getAttribute('data-passbook')); };
      });
      listBox.querySelectorAll('[data-idcard]').forEach(function(b) {
        b.onclick = function() { FS.KycIdCard.openIdCardModal(state, b.getAttribute('data-idcard')); };
      });
      listBox.querySelectorAll('[data-kyc]').forEach(function(b) {
        b.onclick = function() { FS.KycIdCard.openKycModal(state, b.getAttribute('data-kyc')); };
      });
      listBox.querySelectorAll('[data-rate]').forEach(function(b) {
        b.onclick = function() { FS.SmartPay.openRateHistoryModal(state, b.getAttribute('data-rate')); };
      });
      listBox.querySelectorAll('[data-edit-mem]').forEach(function(b) {
        b.onclick = function() { openManageMemberModal(state, b.getAttribute('data-edit-mem')); };
      });
    }

    drawList();

    document.getElementById('mem-search').oninput = function(e) {
      searchQuery = e.target.value;
      drawList();
    };
    slot.querySelectorAll('[data-mf]').forEach(function(btn) {
      btn.onclick = function() {
        statusFilter = btn.getAttribute('data-mf');
        slot.querySelectorAll('[data-mf]').forEach(function(x) { x.classList.toggle('active', x === btn); });
        drawList();
      };
    });

    document.getElementById('btn-mp-copy').onclick = function() {
      if (navigator.clipboard && inviteCode !== '-') {
        navigator.clipboard.writeText(inviteCode).then(function() { FS.UI.toast('ইনভাইট কোড কপি হয়েছে: ' + inviteCode); });
      } else {
        FS.UI.toast('ইনভাইট কোড: ' + inviteCode);
      }
    };
    document.getElementById('btn-mp-share').onclick = function() {
      var txt = '"' + (state.settings.name || 'সমিতি') + '"-এ যোগ দিন!\nফ্রেন্ডস সমবায় সমিতি অ্যাপ খুলে এই ইনভাইট কোডটি দিন: ' + inviteCode;
      FS.UI.openModal('ইনভাইট কোড শেয়ার করুন',
        '<div class="neo-inset" style="margin-bottom:12px;">' + FS.esc(txt).replace(/\n/g, '<br/>') + '</div>' +
        '<div class="grid-2">' +
          '<button id="inv-sms" class="btn btn-blue">SMS-এ শেয়ার</button>' +
          '<button id="inv-wa" class="btn btn-green">WhatsApp-এ শেয়ার</button>' +
        '</div>',
        function() {
          document.getElementById('inv-sms').onclick = function() { FS.UI.sendFreeSms('', txt); };
          document.getElementById('inv-wa').onclick = function() { FS.UI.sendFreeWhatsApp('', txt); };
        }
      );
    };

    if (document.getElementById('btn-add-shadow')) {
      document.getElementById('btn-add-shadow').onclick = function() { openAddMemberModal(state); };
    }

    slot.querySelectorAll('[data-jr-ok], [data-jr-no]').forEach(function(btn) {
      btn.onclick = async function() {
        var isApprove = btn.hasAttribute('data-jr-ok');
        var reqId = btn.getAttribute(isApprove ? 'data-jr-ok' : 'data-jr-no');
        var res = await FS.Api.call('join_review', {
          somity_id: FS.App.activeSomityId,
          req_id: reqId,
          decision: isApprove ? 'approve' : 'reject'
        });
        FS.UI.toast(res.ok ? (isApprove ? 'সদস্য অনুমোদিত হয়েছে ✓' : 'আবেদন বাতিল করা হয়েছে') : (res.error || 'ব্যর্থ'));
        if (res.ok) FS.App.refreshActive(true);
      };
    });
  }

  function openAddMemberModal(state) {
    var photoData = '';
    var isOwner = state.role === 'owner';
    FS.UI.openModal('নতুন সদস্য যোগ করুন',
      '<div class="neo-inset muted" style="margin-bottom:10px;">অ্যাপ না থাকলেও সদস্য যোগ করে হিসাব শুরু করা যাবে। পরে ওই মোবাইল নম্বরে অ্যাকাউন্ট খুললেই তাঁর সব সঞ্চয় ও পাসবই অটোমেটিক যুক্ত হয়ে যাবে।</div>' +
      '<label class="field-lbl">সদস্যের পূর্ণ নাম *</label><input id="am-name" class="neo-input" placeholder="যেমন: মো. রফিকুল ইসলাম" />' +
      '<label class="field-lbl">মোবাইল নম্বর *</label><input id="am-phone" class="neo-input" type="tel" placeholder="01XXXXXXXXX" />' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">এরিয়া / জোন</label><input id="am-area" class="neo-input" value="সাধারণ" /></div>' +
        '<div><label class="field-lbl">শেয়ার সংখ্যা</label><input id="am-shares" type="number" class="neo-input" value="1" /></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">সাবেক জমা / Legacy (৳)</label><input id="am-legacy" type="number" class="neo-input" value="0" /></div>' +
        '<div><label class="field-lbl">প্রাথমিক এককালীন মূলধন (৳)</label><input id="am-onetime" type="number" class="neo-input" value="0" /></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">হিসাব শুরুর মাস</label><input id="am-start" type="month" class="neo-input" value="' + FS.curPeriod() + '" /></div>' +
        '<div><label class="field-lbl">আলাদা মাসিক চাঁদা (৳, ঐচ্ছিক)</label><input id="am-mrate" type="number" class="neo-input" placeholder="সমিতির ডিফল্ট" /></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">নমিনির নাম</label><input id="am-nom-name" class="neo-input" placeholder="যেমন: ফাতেমা বেগম" /></div>' +
        '<div><label class="field-lbl">সম্পর্ক</label><input id="am-nom-rel" class="neo-input" placeholder="স্ত্রী / পুত্র / মাতা" /></div>' +
      '</div>' +
      '<label class="field-lbl">নমিনির মোবাইল নম্বর (ঐচ্ছিক)</label><input id="am-nom-phone" type="tel" class="neo-input" placeholder="01XXXXXXXXX" />' +
      '<label class="field-lbl">রোল নির্ধারণ</label>' +
      '<select id="am-role" class="neo-select">' +
        '<option value="member">সাধারণ সদস্য (Member)</option>' +
        '<option value="auditor">কমিটি অডিটর (Read-Only)</option>' +
        '<option value="officer">মাঠকর্মী (Officer)</option>' +
        '<option value="cashier">কোষাধ্যক্ষ (Cashier)</option>' +
        (isOwner ? '<option value="admin">এডমিন (Admin)</option>' : '') +
      '</select>' +
      '<label class="field-lbl">সদস্যের ছবি / NID (ঐচ্ছিক, অটো কমপ্রেস হবে)</label>' +
      '<input id="am-photo" type="file" accept="image/*" class="neo-input" />' +
      '<button id="btn-am-save" class="btn btn-coral" style="width:100%;margin-top:14px;">সদস্য যুক্ত করুন</button>',
      function() {
        document.getElementById('am-photo').onchange = async function(e) {
          var f = e.target.files && e.target.files[0];
          if (f) { photoData = await FS.UI.compressImageFile(f, 200); FS.UI.toast('ছবি প্রস্তুত'); }
        };
        document.getElementById('btn-am-save').onclick = async function() {
          var res = await FS.Api.call('member_add_shadow', {
            somity_id: FS.App.activeSomityId,
            name: document.getElementById('am-name').value.trim(),
            phone: document.getElementById('am-phone').value.trim(),
            area: document.getElementById('am-area').value.trim() || 'সাধারণ',
            shares: Math.max(1, Number(document.getElementById('am-shares').value || 1)),
            role: document.getElementById('am-role').value,
            photo_url: photoData,
            config: {
              legacy_deposit: Math.max(0, Number(document.getElementById('am-legacy').value || 0)),
              initial_onetime: Math.max(0, Number(document.getElementById('am-onetime').value || 0)),
              start_month: document.getElementById('am-start').value || FS.curPeriod(),
              monthly_rate: Math.max(0, Number(document.getElementById('am-mrate').value || 0))
            },
            nominee: {
              name: document.getElementById('am-nom-name').value.trim(),
              relation: document.getElementById('am-nom-rel').value.trim(),
              phone: document.getElementById('am-nom-phone').value.trim()
            }
          });
          if (!res.ok) return FS.UI.toast(res.error || 'সদস্য যোগ করতে ব্যর্থ');
          FS.UI.closeModal();
          FS.UI.toast(res.auto_linked ? 'সদস্য যুক্ত ও অ্যাপ অ্যাকাউন্ট অটো-লিংক হয়েছে!' : 'অফলাইন সদস্য যুক্ত হয়েছে (লগইনে অটো-লিংক হবে)');
          FS.App.refreshActive(true);
        };
      }
    );
  }

  function openDigitalPassbook(state, memberId) {
    var m = (state.members || []).find(function(x) { return x.member_id === memberId; });
    if (!m) return;
    var nom = parseNominee(m.nominee_json);
    var txs = (state.ledger || []).filter(function(t) {
      return t.member_id === memberId && String(t.is_voided) !== 'yes';
    }).sort(function(a, b) { return Number(a.created_at) - Number(b.created_at); });

    var totalIn = 0, totalOut = 0, running = 0;
    var rowsHtml = txs.map(function(t) {
      var amt = Number(t.amount || 0);
      var dep = 0, wdr = 0;
      if (t.type === 'deposit' || t.type === 'installment' || t.type === 'dividend') {
        dep = amt; totalIn += amt; running += amt;
      } else if (t.type === 'withdraw') {
        wdr = amt; totalOut += amt; running -= amt;
      }
      return '<tr>' +
        '<td>' + FS.formatDateBn(t.created_at) + '</td>' +
        '<td>' + FS.esc(t.type) + (t.period ? '<div class="muted">' + FS.toBn(t.period) + '</div>' : '') + '</td>' +
        '<td style="color:var(--accent-green);">' + (dep ? FS.taka(dep) : '-') + '</td>' +
        '<td style="color:var(--accent);">' + (wdr ? FS.taka(wdr) : '-') + '</td>' +
        '<td><strong>' + FS.taka(running) + '</strong></td>' +
      '</tr>';
    }).join('');

    FS.UI.openModal('ডিজিটাল পাসবই — ' + m.name,
      '<div class="passbook-banner">' +
        '<div class="row-gap" style="margin-bottom:8px;">' +
          avatarHtml(m) +
          '<div>' +
            '<div style="font-weight:700;font-size:15.5px;">' + FS.esc(m.name) + ' <span class="muted">#' + FS.esc(FS.padMemberNo(m.member_no)) + '</span></div>' +
            '<div class="muted">' + FS.toBn(m.phone) + ' • ' + FS.esc(m.area || 'সাধারণ') + ' • শেয়ার: ' + FS.toBn(m.shares || 1) + '</div>' +
            '<div class="muted">নমিনি: ' + FS.esc(nom.name ? (nom.name + (nom.relation ? ' (' + nom.relation + ')' : '')) : 'উল্লেখ নেই') + (nom.phone ? ' • ' + FS.toBn(nom.phone) : '') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="neo-inset" style="padding:8px;"><div class="muted">মোট জমা</div><strong style="color:var(--accent-green);">' + FS.taka(totalIn) + '</strong></div>' +
          '<div class="neo-inset" style="padding:8px;"><div class="muted">বর্তমান স্থিতি</div><strong style="color:var(--accent-blue);font-size:15px;">' + FS.taka(running) + '</strong></div>' +
        '</div>' +
      '</div>' +
      '<div class="tbl-wrap"><table class="neo-table">' +
        '<thead><tr><th>তারিখ</th><th>বিবরণ</th><th>জমা</th><th>উত্তোলন</th><th>স্থিতি</th></tr></thead>' +
        '<tbody>' + (rowsHtml || '<tr><td colspan="5" class="muted-center">এখনো কোনো লেনদেন এন্ট্রি হয়নি</td></tr>') + '</tbody>' +
      '</table></div>' +
      '<div class="grid-2" style="margin-top:14px;">' +
        '<button id="pb-sms" class="btn btn-sm btn-blue">স্থিতি SMS পাঠান</button>' +
        '<button id="pb-wa" class="btn btn-sm btn-green">WhatsApp-এ পাঠান</button>' +
      '</div>',
      function() {
        var summary = (state.settings.name || 'সমিতি') + ' পাসবই সারসংক্ষেপ — ' + m.name + ' (#' + m.member_no + '): মোট জমা ' + FS.taka(totalIn) + ', উত্তোলন ' + FS.taka(totalOut) + ', বর্তমান স্থিতি ' + FS.taka(running) + '।';
        document.getElementById('pb-sms').onclick = function() { FS.UI.sendFreeSms(m.phone, summary); };
        document.getElementById('pb-wa').onclick = function() { FS.UI.sendFreeWhatsApp(m.phone, summary); };
      }
    );
  }

  function openManageMemberModal(state, memberId) {
    var m = (state.members || []).find(function(x) { return x.member_id === memberId; });
    if (!m) return;
    var nom = parseNominee(m.nominee_json);
    var isOwner = state.role === 'owner';
    var newPhoto = undefined;
    var draftPerms = Object.assign({}, FS.getDefaultRolePerms(m.role));
    try {
      var savedP = JSON.parse(m.perms_json || '{}');
      Object.keys(draftPerms).forEach(function(k) { if (typeof savedP[k] === 'boolean') draftPerms[k] = savedP[k]; });
    } catch (e) {}

    FS.UI.openModal('সদস্য ম্যানেজ — ' + m.name,
      '<label class="field-lbl">সদস্যের নাম</label><input id="em-name" class="neo-input" value="' + FS.esc(m.name) + '" />' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">শেয়ার সংখ্যা</label><input id="em-shares" type="number" class="neo-input" value="' + (m.shares || 1) + '" /></div>' +
        '<div><label class="field-lbl">এরিয়া / জোন</label><input id="em-area" class="neo-input" value="' + FS.esc(m.area || 'সাধারণ') + '" /></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">নমিনির নাম</label><input id="em-nom-name" class="neo-input" value="' + FS.esc(nom.name || '') + '" /></div>' +
        '<div><label class="field-lbl">সম্পর্ক</label><input id="em-nom-rel" class="neo-input" value="' + FS.esc(nom.relation || '') + '" /></div>' +
      '</div>' +
      '<label class="field-lbl">নমিনির ফোন</label><input id="em-nom-phone" type="tel" class="neo-input" value="' + FS.esc(nom.phone || '') + '" />' +
      '<label class="field-lbl">ছবি / NID আপডেট (ঐচ্ছিক)</label><input id="em-photo" type="file" accept="image/*" class="neo-input" />' +
      (isOwner && m.role !== 'owner' ?
        '<label class="field-lbl">রোল ও দায়িত্ব ভাগ (Owner Only)</label>' +
        '<select id="em-role" class="neo-select">' +
          ['member', 'auditor', 'officer', 'cashier', 'admin'].map(function(r) {
            return '<option value="' + r + '" ' + (m.role === r ? 'selected' : '') + '>' + FS.ROLE_LABELS[r] + '</option>';
          }).join('') +
        '</select>' +
        '<label class="field-lbl">কাস্টম কাজের অনুমতি (দায়িত্ব অন/অফ)</label>' +
        '<div class="neo-inset" id="em-perms-box"></div>' : '') +
      '<div class="grid-2" style="margin-top:14px;">' +
        '<button id="btn-em-save" class="btn btn-coral">তথ্য আপডেট</button>' +
        '<button id="btn-em-pin" class="btn btn-gold">PIN রিসেট কোড</button>' +
      '</div>' +
      (m.role !== 'owner' ?
        '<div class="grid-2" style="margin-top:10px;">' +
          (m.status === 'active'
            ? '<button id="btn-em-susp" class="btn btn-sm">সাময়িক স্থগিত</button><button id="btn-em-left" class="btn btn-sm btn-danger">সদস্য বাদ দিন (সফট-ডিলিট)</button>'
            : '<button id="btn-em-react" class="btn btn-sm btn-green" style="grid-column:span 2;">পুনরায় সক্রিয় করুন</button>') +
        '</div>' : '') +
      (isOwner && m.role !== 'owner' && m.status === 'active' ?
        '<button id="btn-em-exit-noc" class="btn btn-gold" style="width:100%;margin-top:10px;">বিদায় সেটেলমেন্ট ও ডিজিটাল NOC</button>' : '') +
      (isOwner && m.role !== 'owner' && m.status === 'active' && m.user_id ?
        '<button id="btn-em-transfer" class="btn btn-blue" style="width:100%;margin-top:10px;">প্রতিষ্ঠাতা (Owner) দায়িত্ব হস্তান্তর করুন</button>' : ''),
      function() {
        function drawPermsBox() {
          var pBox = document.getElementById('em-perms-box');
          if (!pBox) return;
          var rSel = document.getElementById('em-role');
          var curR = rSel ? rSel.value : m.role;
          if (curR === 'auditor') {
            pBox.innerHTML = '<div class="muted">কমিটি অডিটর সবসময় Read-Only (শুধু অডিট ও রিপোর্ট দেখতে পারবেন)।</div>';
            return;
          }
          pBox.innerHTML = Object.keys(FS.PERM_LABELS).map(function(k) {
            return '<div class="perm-row"><span>' + FS.esc(FS.PERM_LABELS[k]) + '</span>' +
              '<button type="button" class="neo-switch ' + (draftPerms[k] ? 'on' : '') + '" data-pm-k="' + k + '"><span class="thumb"></span></button></div>';
          }).join('');
          pBox.querySelectorAll('[data-pm-k]').forEach(function(b) {
            b.onclick = function() {
              var k = b.getAttribute('data-pm-k');
              draftPerms[k] = !draftPerms[k];
              drawPermsBox();
            };
          });
        }
        drawPermsBox();
        var emRoleEl = document.getElementById('em-role');
        if (emRoleEl) {
          emRoleEl.onchange = function() {
            draftPerms = Object.assign({}, FS.getDefaultRolePerms(emRoleEl.value));
            drawPermsBox();
          };
        }
        document.getElementById('em-photo').onchange = async function(e) {
          var f = e.target.files && e.target.files[0];
          if (f) { newPhoto = await FS.UI.compressImageFile(f, 200); FS.UI.toast('নতুন ছবি প্রস্তুত'); }
        };
        document.getElementById('btn-em-save').onclick = async function() {
          var roleEl = document.getElementById('em-role');
          var payload = {
            somity_id: FS.App.activeSomityId,
            member_id: m.member_id,
            name: document.getElementById('em-name').value.trim(),
            shares: Math.max(1, Number(document.getElementById('em-shares').value || 1)),
            area: document.getElementById('em-area').value.trim(),
            nominee: {
              name: document.getElementById('em-nom-name').value.trim(),
              relation: document.getElementById('em-nom-rel').value.trim(),
              phone: document.getElementById('em-nom-phone').value.trim()
            },
            role: roleEl ? roleEl.value : undefined,
            perms: (isOwner && m.role !== 'owner') ? draftPerms : undefined
          };
          if (newPhoto !== undefined) payload.photo_url = newPhoto;
          var res = await FS.Api.call('member_update', payload);
          FS.UI.toast(res.ok ? 'সদস্যের তথ্য আপডেট হয়েছে' : (res.error || 'ব্যর্থ'));
          if (res.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
        };

        document.getElementById('btn-em-pin').onclick = async function() {
          var res = await FS.Api.call('issue_pin_reset', { somity_id: FS.App.activeSomityId, target_phone: m.phone });
          if (!res.ok) return FS.UI.toast(res.error || 'কোড তৈরি ব্যর্থ');
          var msg = (state.settings.name || 'সমিতি') + ' PIN রিসেট কোড: ' + res.reset_code + ' (মেয়াদ ৬০ মিনিট)। অ্যাপের "PIN ভুলে গেছি" ট্যাবে এটি ব্যবহার করুন।';
          FS.UI.openModal('৬-ডিজিট PIN রিসেট কোড',
            '<div class="neo-inset" style="text-align:center;font-size:26px;font-weight:700;letter-spacing:4px;color:var(--accent);">' + FS.esc(res.reset_code) + '</div>' +
            '<div class="muted-center">মেয়াদ ১ ঘণ্টা। নিচের বাটনে ট্যাপ করে সদস্যকে পাঠিয়ে দিন।</div>' +
            '<div class="grid-2">' +
              '<button id="rst-sms" class="btn btn-blue">SMS পাঠান</button>' +
              '<button id="rst-wa" class="btn btn-green">WhatsApp</button>' +
            '</div>',
            function() {
              document.getElementById('rst-sms').onclick = function() { FS.UI.sendFreeSms(m.phone, msg); };
              document.getElementById('rst-wa').onclick = function() { FS.UI.sendFreeWhatsApp(m.phone, msg); };
            }
          );
        };

        var suspBtn = document.getElementById('btn-em-susp');
        if (suspBtn) {
          suspBtn.onclick = async function() {
            var res = await FS.Api.call('member_update', { somity_id: FS.App.activeSomityId, member_id: m.member_id, status: 'suspended' });
            FS.UI.toast(res.ok ? 'সদস্য সাময়িকভাবে স্থগিত হয়েছেন' : (res.error || 'ব্যর্থ'));
            if (res.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
        var leftBtn = document.getElementById('btn-em-left');
        if (leftBtn) {
          leftBtn.onclick = async function() {
            var res = await FS.Api.call('member_update', { somity_id: FS.App.activeSomityId, member_id: m.member_id, status: 'left' });
            FS.UI.toast(res.ok ? 'সদস্য সফট-ডিলিট হয়েছে (আগের সব হিসাব অক্ষুণ্ণ থাকবে)' : (res.error || 'ব্যর্থ'));
            if (res.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
        var reactBtn = document.getElementById('btn-em-react');
        if (reactBtn) {
          reactBtn.onclick = async function() {
            var res = await FS.Api.call('member_update', { somity_id: FS.App.activeSomityId, member_id: m.member_id, status: 'active' });
            FS.UI.toast(res.ok ? 'সদস্য পুনরায় সক্রিয় হয়েছে ✓' : (res.error || 'ব্যর্থ'));
            if (res.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
        var exitBtn = document.getElementById('btn-em-exit-noc');
        if (exitBtn && FS.Governance) {
          exitBtn.onclick = function() { FS.UI.closeModal(); FS.Governance.openExitSettlementModal(state, m.member_id); };
        }
        var trBtn = document.getElementById('btn-em-transfer');
        if (trBtn) {
          trBtn.onclick = async function() {
            var res = await FS.Api.call('member_transfer_owner', { somity_id: FS.App.activeSomityId, target_member_id: m.member_id });
            FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
            if (res.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
      }
    );
  }

  /* ==================== 2. VERSIONED POLICY ENGINE & ACKNOWLEDGEMENT LOG ==================== */
  function renderPolicy(slot, state, isAdmin) {
    var policies = (state.policies || []).slice().sort(function(a, b) { return Number(a.version) - Number(b.version); });
    var latest = policies[policies.length - 1];
    var clauses = [];
    var rules = {};
    try { clauses = latest ? JSON.parse(latest.clauses_bn || '[]') : []; } catch (e) {}
    try { rules = latest ? JSON.parse(latest.rules_json || '{}') : {}; } catch (e) {}

    var ver = latest ? Number(latest.version || 1) : 1;
    var session = FS.Auth.getSession();
    var myUid = session && session.user ? session.user.user_id : '';
    var activeMems = (state.members || []).filter(function(m) { return m.status === 'active'; });
    var acks = (state.policy_acks || []).filter(function(a) { return Number(a.policy_version) === ver; });
    var ackUids = acks.map(function(a) { return a.user_id; });
    var iAcked = ackUids.indexOf(myUid) !== -1;
    var ackPct = activeMems.length ? Math.min(100, Math.round((acks.length / activeMems.length) * 100)) : 0;

    var st = state.settings || {};
    var instVal = rules.installment || st.installment_amount || 500;
    var dueVal = rules.due_day || st.due_day || 10;
    var fineVal = rules.fine !== undefined ? rules.fine : (st.late_fine || 0);
    var loanX = rules.max_loan_multiplier || st.max_loan_multiplier || 3;

    var prevVersionsHtml = policies.length > 1 ? (
      '<div class="neo-card">' +
        '<div style="font-weight:700;margin-bottom:8px;">পূর্ববর্তী নীতিমালা ভার্শন হিস্ট্রি (' + FS.toBn(policies.length - 1) + ')</div>' +
        policies.slice(0, -1).reverse().map(function(p) {
          var pCl = [];
          try { pCl = JSON.parse(p.clauses_bn || '[]'); } catch (e) {}
          return '<div class="neo-inset" style="margin-bottom:8px;">' +
            '<div class="row-between"><strong>ভার্সন ' + FS.toBn(p.version) + '</strong><span class="muted">' + FS.esc(p.updated_by || '') + ' • ' + FS.formatDateBn(p.updated_at) + '</span></div>' +
            '<div class="muted" style="margin-top:4px;">' + FS.toBn(pCl.length) + 'টি ধারা ছিল</div>' +
          '</div>';
        }).join('') +
      '</div>'
    ) : '';

    slot.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:10px;">' +
          '<div>' +
            '<h3 style="margin:0;">সমিতির নীতিমালা (ভার্সন ' + FS.toBn(ver) + ')</h3>' +
            '<div class="muted">সর্বশেষ আপডেট: ' + FS.esc(latest ? latest.updated_by : '-') + ' • ' + FS.formatDateBn(latest ? latest.updated_at : 0) + '</div>' +
          '</div>' +
          (isAdmin ? '<button id="btn-edit-pol" class="btn btn-sm btn-gold">আপডেট করুন</button>' : '') +
        '</div>' +
        '<div class="grid-2" style="margin-bottom:12px;">' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">প্রতি শেয়ার কিস্তি</div><strong>' + FS.taka(instVal) + '</strong></div>' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">কিস্তির শেষ তারিখ</div><strong>প্রতি মাসের ' + FS.toBn(dueVal) + ' তারিখ</strong></div>' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">বিলম্ব জরিমানা</div><strong>' + FS.taka(fineVal) + '</strong></div>' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">সর্বোচ্চ ঋণ সীমা</div><strong>সঞ্চয়ের ' + FS.toBn(loanX) + ' গুণ</strong></div>' +
        '</div>' +
        clauses.map(function(cl, i) {
          return '<div class="neo-inset policy-clause-item">' +
            '<span class="policy-clause-num">' + FS.toBn(i + 1) + '</span>' +
            '<div>' + FS.esc(cl) + '</div>' +
          '</div>';
        }).join('') +
        '<div class="neo-inset" style="margin-top:12px;">' +
          '<div class="row-between" style="margin-bottom:6px;">' +
            '<span style="font-weight:700;font-size:12.5px;">সদস্যদের ডিজিটাল সম্মতি (' + FS.toBn(acks.length) + '/' + FS.toBn(activeMems.length) + ')</span>' +
            '<button id="btn-view-acks" class="btn btn-sm">তালিকা দেখুন</button>' +
          '</div>' +
          '<div class="neo-prog-track"><div class="neo-prog-fill" style="width:' + ackPct + '%;"></div></div>' +
        '</div>' +
        (!iAcked
          ? '<button id="btn-ack-pol" class="btn btn-green" style="width:100%;margin-top:12px;">' + FSIcons.svg('check', 16) + ' আমি ভার্সন ' + FS.toBn(ver) + ' নীতিমালায় একমত</button>'
          : '<div class="badge badge-green" style="margin-top:10px;">✓ আপনি বর্তমান ভার্সন ' + FS.toBn(ver) + '-এ সম্মতি দিয়েছেন</div>') +
      '</div>' +
      prevVersionsHtml;

    document.getElementById('btn-view-acks').onclick = function() {
      var listHtml = activeMems.map(function(m) {
        var ok = m.user_id && ackUids.indexOf(m.user_id) !== -1;
        return '<div class="neo-inset row-between" style="margin-bottom:6px;">' +
          '<span><strong>' + FS.esc(m.name) + '</strong> <span class="muted">#' + FS.esc(FS.padMemberNo(m.member_no)) + '</span></span>' +
          (ok ? '<span class="badge badge-green">একমত ✓</span>' : '<span class="badge badge-coral">বাকি আছে</span>') +
        '</div>';
      }).join('');
      FS.UI.openModal('নীতিমালা সম্মতি তালিকা (v' + FS.toBn(ver) + ')', listHtml);
    };

    if (document.getElementById('btn-ack-pol')) {
      document.getElementById('btn-ack-pol').onclick = async function() {
        var myM = activeMems.find(function(x) { return x.user_id === myUid; });
        var res = await FS.Api.call('policy_ack', {
          somity_id: FS.App.activeSomityId,
          member_id: myM ? myM.member_id : '',
          version: ver
        });
        if (res.ok) {
          FS.UI.toast('আপনার ডিজিটাল সম্মতি সংরক্ষিত হয়েছে ✓');
          FS.App.refreshActive(true);
        }
      };
    }

    if (document.getElementById('btn-edit-pol')) {
      document.getElementById('btn-edit-pol').onclick = function() {
        FS.UI.openModal('নীতিমালা আপডেট (নতুন ভার্সন ' + FS.toBn(ver + 1) + ')',
          '<div class="grid-2">' +
            '<div><label class="field-lbl">মাসিক কিস্তি (৳)</label><input id="pu-inst" type="number" class="neo-input" value="' + instVal + '" /></div>' +
            '<div><label class="field-lbl">শেষ তারিখ</label><input id="pu-due" type="number" class="neo-input" value="' + dueVal + '" /></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">বিলম্ব জরিমানা (৳)</label><input id="pu-fine" type="number" class="neo-input" value="' + fineVal + '" /></div>' +
            '<div><label class="field-lbl">সর্বোচ্চ ঋণ (গুণ)</label><input id="pu-loanx" type="number" class="neo-input" value="' + loanX + '" /></div>' +
          '</div>' +
          '<label class="field-lbl">বাংলা নীতিমালার ধারা (প্রতি লাইনে একটি ধারা)</label>' +
          '<textarea id="pu-clauses" class="neo-textarea" rows="6">' + FS.esc(clauses.join('\n')) + '</textarea>' +
          '<button id="btn-pu-save" class="btn btn-coral" style="width:100%;margin-top:14px;">প্রকাশ করুন ও চ্যাটে পিন্ড নোটিশ দিন</button>',
          function() {
            document.getElementById('btn-pu-save').onclick = async function() {
              var nextClauses = document.getElementById('pu-clauses').value.split('\n').map(function(x) { return x.trim(); }).filter(Boolean);
              if (!nextClauses.length) return FS.UI.toast('কমপক্ষে ১টি ধারা লিখুন');
              var res = await FS.Api.call('policy_update', {
                somity_id: FS.App.activeSomityId,
                rules: {
                  installment: Number(document.getElementById('pu-inst').value || instVal),
                  due_day: Number(document.getElementById('pu-due').value || dueVal),
                  fine: Number(document.getElementById('pu-fine').value || 0),
                  max_loan_multiplier: Number(document.getElementById('pu-loanx').value || loanX)
                },
                clauses_bn: nextClauses
              });
              if (!res.ok) return FS.UI.toast(res.error || 'আপডেট ব্যর্থ');
              FS.UI.closeModal();
              FS.UI.toast('নীতিমালা ভার্সন ' + FS.toBn(res.version) + ' প্রকাশিত ও চ্যাটে নোটিশ গেছে');
              FS.App.refreshActive(true);
            };
          }
        );
      };
    }
  }

  /* ==================== 3. DYNAMIC BRANDING & MODULE TOGGLE SETTINGS ==================== */
  function renderSettings(slot, state) {
    var st = state.settings || {};
    var mods = Object.assign({ tan_somity: false, dps_fdr: false, officer_mode: false, office_finance: true, investments_land: true }, st.modules || {});
    var patch = {};

    slot.innerHTML =
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 10px;">সমিতি ব্র্যান্ডিং (আইকন, সিল ও স্বাক্ষর)</h3>' +
        '<label class="field-lbl">সমিতির নাম</label>' +
        '<input id="st-name" class="neo-input" value="' + FS.esc(st.name || '') + '" />' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">সমিতির শুরুর মাস-বছর</label><input id="st-start-mo" type="month" class="neo-input" value="' + FS.esc(st.start_month || FS.curPeriod()) + '" /></div>' +
          '<div><label class="field-lbl">প্রাথমিক জমা / শেয়ার (৳)</label><input id="st-init-dep" type="number" class="neo-input" value="' + Number(st.initial_deposit_per_share || 0) + '" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">প্রতি শেয়ার কিস্তি (৳)</label><input id="st-inst" type="number" class="neo-input" value="' + (st.installment_amount || 500) + '" /></div>' +
          '<div><label class="field-lbl">শেষ তারিখ (১-২৮)</label><input id="st-due" type="number" class="neo-input" value="' + (st.due_day || 10) + '" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">বিলম্ব জরিমানা (৳)</label><input id="st-fine" type="number" class="neo-input" value="' + (st.late_fine || 0) + '" /></div>' +
          '<div><label class="field-lbl">সর্বোচ্চ ঋণ (গুণ)</label><input id="st-loanx" type="number" class="neo-input" value="' + (st.max_loan_multiplier || 3) + '" /></div>' +
        '</div>' +
        '<div class="neo-inset" style="margin-top:10px;">' +
          '<div class="row-between"><span>স্বয়ংক্রিয় দশমিক শেয়ার মোড (মোট মূলধন ÷ শেয়ার মূল্য)</span>' +
            '<input type="checkbox" id="st-dec-share" ' + (st.auto_decimal_shares ? 'checked' : '') + ' /></div>' +
          '<label class="field-lbl">১ শেয়ারের মূল্য (৳ — যেমন ১,০০,০০০)</label>' +
          '<input id="st-share-unit" type="number" class="neo-input" value="' + (st.share_unit_value || 100000) + '" />' +
        '</div>' +
        '<label class="field-lbl">সমিতির আইকন / লোগো</label>' +
        '<div class="brand-asset-row"><img id="prev-icon" class="brand-asset-prev" src="' + FS.esc(st.icon_data_url || './icon-192.png') + '" alt="" /><input id="st-icon" type="file" accept="image/*" class="neo-input" style="flex:1;" /></div>' +
        '<label class="field-lbl">অফিশিয়াল সিল (PNG রসিদে অটো বসবে)</label>' +
        '<div class="brand-asset-row"><img id="prev-seal" class="brand-asset-prev" src="' + FS.esc(st.seal_data_url || './favicon.png') + '" alt="" /><input id="st-seal" type="file" accept="image/*" class="neo-input" style="flex:1;" /></div>' +
        '<label class="field-lbl">সভাপতি / কোষাধ্যক্ষের স্বাক্ষর</label>' +
        '<div class="brand-asset-row"><img id="prev-sig" class="brand-asset-prev" src="' + FS.esc(st.signature_data_url || './favicon.png') + '" alt="" /><input id="st-sig" type="file" accept="image/*" class="neo-input" style="flex:1;" /></div>' +
        '<label class="field-lbl">ঐচ্ছিক মডিউল (অন / অফ সুইচ)</label>' +
        '<div class="neo-inset" id="st-mod-box" style="display:flex;flex-direction:column;gap:10px;"></div>' +
        '<button id="btn-st-save" class="btn btn-coral" style="width:100%;margin-top:16px;">সব সেটিংস সেভ করুন</button>' +
      '</div>' +
      '<div class="glass-card row-between">' +
        '<div><strong>সময়মতো ব্যাকগ্রাউন্ড নোটিফিকেশন</strong><div class="muted">Zero-API পিং চালু রাখতে Battery Unrestricted দিন</div></div>' +
        '<button id="btn-bat-opt" class="btn btn-sm btn-gold">চালু করুন</button>' +
      '</div>';

    function drawMods() {
      var list = [
        ['tan_somity', 'টান সমিতি (স্বচ্ছ ডিজিটাল ড্র)'],
        ['dps_fdr', 'DPS ও FDR (মেয়াদি আমানত)'],
        ['officer_mode', 'Officer / মাঠকর্মী আদায় ও হ্যান্ডওভার'],
        ['office_finance', 'সমিতির অফিস আয়-ব্যয়'],
        ['investments_land', 'মাল্টি-ব্যাংক, বিনিয়োগ ও জমি মডিউল']
      ];
      document.getElementById('st-mod-box').innerHTML = list.map(function(d) {
        return '<div class="row-between"><span>' + d[1] + '</span>' +
          '<button type="button" class="neo-switch ' + (mods[d[0]] ? 'on' : '') + '" data-st-tg="' + d[0] + '"><span class="thumb"></span></button></div>';
      }).join('');
      slot.querySelectorAll('[data-st-tg]').forEach(function(b) {
        b.onclick = function() {
          var k = b.getAttribute('data-st-tg');
          mods[k] = !mods[k];
          drawMods();
        };
      });
    }
    drawMods();

    [['st-icon', 'icon_data_url', 'prev-icon'], ['st-seal', 'seal_data_url', 'prev-seal'], ['st-sig', 'signature_data_url', 'prev-sig']].forEach(function(row) {
      document.getElementById(row[0]).onchange = async function(e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var dataUrl = await FS.UI.compressImageFile(f, 220);
        patch[row[1]] = dataUrl;
        document.getElementById(row[2]).src = dataUrl;
        FS.UI.toast('ছবি কমপ্রেস ও প্রিভিউ প্রস্তুত');
      };
    });

    document.getElementById('btn-st-save').onclick = async function() {
      patch.name = document.getElementById('st-name').value.trim() || st.name;
      patch.start_month = FS.normalizePeriod(document.getElementById('st-start-mo').value || FS.curPeriod());
      patch.initial_deposit_per_share = Math.max(0, Number(document.getElementById('st-init-dep').value || 0));
      patch.installment_amount = Math.max(10, Number(document.getElementById('st-inst').value || 500));
      patch.due_day = Math.max(1, Math.min(28, Number(document.getElementById('st-due').value || 10)));
      patch.late_fine = Math.max(0, Number(document.getElementById('st-fine').value || 0));
      patch.max_loan_multiplier = Math.max(1, Number(document.getElementById('st-loanx').value || 3));
      patch.auto_decimal_shares = !!document.getElementById('st-dec-share').checked;
      patch.share_unit_value = Math.max(10, Number(document.getElementById('st-share-unit').value || 100000));
      patch.modules = mods;

      var res = await FS.Api.call('somity_update_settings', { somity_id: FS.App.activeSomityId, settings: patch });
      if (!res.ok) return FS.UI.toast(res.error || 'সেটিংস সেভ ব্যর্থ');
      if (Array.isArray(res.somities)) {
        var s = FS.Auth.getSession();
        if (s) { s.somities = res.somities; FS.Auth.saveSession(s); }
      }
      FS.UI.toast('সমিতি সেটিংস ও ব্র্যান্ডিং সেভ হয়েছে ✓');
      FS.App.refreshActive(true);
    };

    document.getElementById('btn-bat-opt').onclick = function() {
      if (global.FriendsBridge && typeof global.FriendsBridge.requestIgnoreBatteryOpt === 'function') {
        global.FriendsBridge.requestIgnoreBatteryOpt();
      } else {
        FS.UI.toast('Android APK-তে এই বাটন সরাসরি Battery Unrestricted সেটিং খুলবে');
      }
    };
  }

  function renderBackupPreview(slot, state) {
    slot.innerHTML =
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 6px;">লোকাল ও ক্লাউড ব্যাকআপ</h3>' +
        '<div class="muted" style="margin-bottom:12px;">ব্যাকএন্ডে ৭-দিন রোটেটিং ড্রাইভ ব্যাকআপ ইতিমধ্যেই রেডি আছে। ধাপ ৭-এ পূর্ণাঙ্গ ক্লাউড ব্যাকআপ/রিস্টোর প্যানেল ও অটো-সিঙ্ক যুক্ত হবে।</div>' +
        '<button id="btn-quick-json" class="btn btn-gold" style="width:100%;">এখনই ফোনে JSON স্ন্যাপশট ডাউনলোড করুন</button>' +
      '</div>';
    document.getElementById('btn-quick-json').onclick = function() {
      var json = JSON.stringify(state, null, 2);
      var blob = new Blob([json], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'somity_snapshot_' + FS.curPeriod() + '.json';
      a.click();
      FS.UI.toast('স্ন্যাপশট ডাউনলোড হয়েছে');
    };
  }
})(window);


/* === MODULE: modules/bank-invest/index.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var subView = 'invest'; // 'invest' | 'banks'

  function computeBankBalances(state) {
    var map = {};
    (state.bank_accounts || []).forEach(function(b) {
      map[b.bank_id] = Number(b.opening_balance || 0);
    });
    (state.bank_txns || []).forEach(function(t) {
      var amt = Number(t.amount || 0);
      var ty = String(t.tx_type || '');
      if (ty === 'cash_to_bank' || ty === 'fdr_credit' || ty === 'sale_credit' || ty === 'loan_credit') {
        map[t.bank_id] = (map[t.bank_id] || 0) + amt;
      } else if (ty === 'bank_to_cash' || ty === 'fdr_debit' || ty === 'land_debit' || ty === 'loan_debit') {
        map[t.bank_id] = (map[t.bank_id] || 0) - amt;
      } else if (ty === 'bank_transfer') {
        map[t.bank_id] = (map[t.bank_id] || 0) - amt;
        if (t.to_bank_id) map[t.to_bank_id] = (map[t.to_bank_id] || 0) + amt;
      }
    });
    return map;
  }

  function computeAssetSummary(state) {
    var invTotal = 0, fdrTotal = 0, landPaidTotal = 0, landMarketTotal = 0, actualProfit = 0;
    (state.assets || []).forEach(function(a) {
      var active = String(a.status) === 'active';
      var paid = Number(a.paid_amount !== undefined && a.paid_amount !== '' ? a.paid_amount : (a.principal || 0));
      actualProfit += Number(a.actual_profit || 0);
      if (!active) return;
      if (a.kind === 'investment') invTotal += paid;
      else if (a.kind === 'bank_fdr') fdrTotal += paid;
      else if (a.kind === 'land') {
        landPaidTotal += paid;
        landMarketTotal += Number(a.market_value || a.principal || 0);
      }
    });
    return {
      invTotal: Math.round(invTotal),
      fdrTotal: Math.round(fdrTotal),
      landPaidTotal: Math.round(landPaidTotal),
      landMarketTotal: Math.round(landMarketTotal),
      totalInvested: Math.round(invTotal + fdrTotal + landPaidTotal),
      actualProfit: Math.round(actualProfit)
    };
  }

  FS.BankInvest = {
    setSubView: function(v) { subView = v || 'invest'; },
    computeBankBalances: computeBankBalances,
    computeAssetSummary: computeAssetSummary,

    render: function(slot, state) {
      var canManage = ['owner', 'admin', 'cashier'].indexOf(state.role) !== -1;
      var banks = state.bank_accounts || [];
      var bMap = computeBankBalances(state);
      var totalBankBal = banks.reduce(function(acc, b) { return acc + (bMap[b.bank_id] || 0); }, 0);
      var aSum = computeAssetSummary(state);

      slot.innerHTML =
        '<div class="row-gap" style="margin-bottom:10px;">' +
          '<button class="chip-btn ' + (subView === 'invest' ? 'active' : '') + '" data-biv="invest">বিনিয়োগ, জমি ও FDR</button>' +
          '<button class="chip-btn ' + (subView === 'banks' ? 'active' : '') + '" data-biv="banks">ব্যাংক অ্যাকাউন্ট (' + FS.toBn(banks.length) + ')</button>' +
        '</div>' +
        '<div id="bi-body"></div>';

      slot.querySelectorAll('[data-biv]').forEach(function(b) {
        b.onclick = function() {
          subView = b.getAttribute('data-biv');
          FS.BankInvest.render(slot, state);
        };
      });

      var body = document.getElementById('bi-body');
      if (subView === 'banks') renderBanksView(body, state, banks, bMap, totalBankBal, canManage);
      else renderInvestLandView(body, state, banks, bMap, aSum, canManage);
    }
  };

  /* ==================== MULTI-BANK ACCOUNTS, TRANSFERS & BANK-LINKED FDR ==================== */
  function renderBanksView(body, state, banks, bMap, totalBankBal, canManage) {
    var bNameMap = {};
    banks.forEach(function(b) { bNameMap[b.bank_id] = b.bank_name; });
    var txns = (state.bank_txns || []).slice().reverse().slice(0, 25);

    body.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:10px;">' +
          '<div><div class="muted">মোট ব্যাংক ব্যালেন্স (' + FS.toBn(banks.length) + ' অ্যাকাউন্ট)</div>' +
          '<strong style="font-size:19px;color:var(--accent-blue);">' + FS.taka(totalBankBal) + '</strong></div>' +
          (canManage ? '<div class="row-gap" style="gap:6px;"><button id="btn-add-bank" class="btn btn-sm btn-coral">+ ব্যাংক</button><button id="btn-add-btx" class="btn btn-sm btn-gold">লেনদেন</button></div>' : '') +
        '</div>' +
        (banks.length === 0
          ? '<div class="neo-inset muted-center">কোনো ব্যাংক অ্যাকাউন্ট যোগ করা হয়নি। উপরে "+ ব্যাংক" চাপুন।</div>'
          : banks.map(function(b) {
              var bal = bMap[b.bank_id] || 0;
              return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
                '<div><strong>' + FS.esc(b.bank_name) + '</strong>' + (b.branch ? ' <span class="muted">(' + FS.esc(b.branch) + ')</span>' : '') +
                '<div class="muted">A/C: ' + FS.esc(b.acct_last4 || '-') + ' • প্রারম্ভিক: ' + FS.taka(b.opening_balance) + '</div></div>' +
                '<strong style="font-size:15px;color:var(--accent-green);">' + FS.taka(bal) + '</strong>' +
              '</div>';
            }).join('')
        ) +
      '</div>' +
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:8px;">' +
          '<strong>ব্যাংক লেনদেনের ইতিহাস</strong>' +
          (canManage && banks.length ? '<button id="btn-new-bfdr" class="btn btn-sm btn-blue">+ ব্যাংক FDR</button>' : '') +
        '</div>' +
        (txns.length === 0
          ? '<div class="muted-center">এখনো কোনো ব্যাংক লেনদেন রেকর্ড হয়নি।</div>'
          : txns.map(function(t) {
              var lbl = t.tx_type === 'cash_to_bank' ? 'নগদ → ব্যাংক'
                : (t.tx_type === 'bank_to_cash' ? 'ব্যাংক → নগদ'
                : (t.tx_type === 'bank_transfer' ? 'ব্যাংক → ' + (bNameMap[t.to_bank_id] || 'অন্য ব্যাংক')
                : (t.tx_type === 'fdr_debit' ? 'FDR/বিনিয়োগ কর্তন'
                : (t.tx_type === 'land_debit' ? 'জমি পেমেন্ট'
                : (t.tx_type === 'sale_credit' ? 'সম্পদ বিক্রয়/FDR জমা' : t.tx_type)))));
              return '<div class="neo-inset row-between" style="margin-bottom:6px;font-size:12px;">' +
                '<div><strong>' + FS.esc(bNameMap[t.bank_id] || t.bank_id) + '</strong> • ' + FS.esc(lbl) +
                '<div class="muted">' + FS.esc(t.tx_date || '') + (t.note ? ' • ' + FS.esc(t.note) : '') + '</div></div>' +
                '<strong>' + FS.taka(t.amount) + '</strong>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    if (document.getElementById('btn-add-bank')) {
      document.getElementById('btn-add-bank').onclick = function() { openAddBankModal(); };
    }
    if (document.getElementById('btn-add-btx')) {
      document.getElementById('btn-add-btx').onclick = function() { openBankTxnModal(banks, bMap); };
    }
    if (document.getElementById('btn-new-bfdr')) {
      document.getElementById('btn-new-bfdr').onclick = function() { openAddAssetModal(state, banks, 'bank_fdr'); };
    }
  }

  function openAddBankModal() {
    FS.UI.openModal('নতুন ব্যাংক অ্যাকাউন্ট যোগ করুন',
      '<label class="field-lbl">ব্যাংকের নাম *</label><input id="ba-name" class="neo-input" placeholder="যেমন: সোনালী ব্যাংক / ইসলামী ব্যাংক" />' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">শাখা</label><input id="ba-branch" class="neo-input" placeholder="শাখার নাম" /></div>' +
        '<div><label class="field-lbl">শেষ ৪ ডিজিট / পরিচিতি</label><input id="ba-last4" class="neo-input" placeholder="যেমন: 4821" /></div>' +
      '</div>' +
      '<label class="field-lbl">প্রারম্ভিক ব্যালেন্স (৳)</label><input id="ba-open" type="number" class="neo-input" value="0" />' +
      '<button id="btn-ba-save" class="btn btn-coral" style="width:100%;margin-top:14px;">ব্যাংক সেভ করুন</button>',
      function() {
        document.getElementById('btn-ba-save').onclick = async function() {
          var r = await FS.Api.call('bank_account_save', {
            somity_id: FS.App.activeSomityId,
            bank_name: document.getElementById('ba-name').value.trim(),
            branch: document.getElementById('ba-branch').value.trim(),
            acct_last4: document.getElementById('ba-last4').value.trim(),
            opening_balance: Math.max(0, Number(document.getElementById('ba-open').value || 0))
          });
          FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
          if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
        };
      }
    );
  }

  function openBankTxnModal(banks, bMap) {
    if (!banks.length) return FS.UI.toast('আগে কমপক্ষে ১টি ব্যাংক অ্যাকাউন্ট যোগ করুন');
    var opts = banks.map(function(b) {
      return '<option value="' + FS.esc(b.bank_id) + '">' + FS.esc(b.bank_name) + ' (' + FS.taka(bMap[b.bank_id] || 0) + ')</option>';
    }).join('');

    FS.UI.openModal('ব্যাংক লেনদেন / ট্রান্সফার',
      '<label class="field-lbl">লেনদেনের ধরন</label>' +
      '<select id="bt-type" class="neo-select">' +
        '<option value="cash_to_bank">হাতে নগদ → ব্যাংকে জমা</option>' +
        '<option value="bank_to_cash">ব্যাংক → হাতে নগদ উত্তোলন</option>' +
        '<option value="bank_transfer">এক ব্যাংক → অন্য ব্যাংকে ট্রান্সফার</option>' +
      '</select>' +
      '<label class="field-lbl">ব্যাংক অ্যাকাউন্ট</label><select id="bt-bank" class="neo-select">' + opts + '</select>' +
      '<div id="bt-to-wrap" class="hidden"><label class="field-lbl">গন্তব্য ব্যাংক অ্যাকাউন্ট</label><select id="bt-to" class="neo-select">' + opts + '</select></div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">পরিমাণ (৳)</label><input id="bt-amt" type="number" class="neo-input" value="5000" /></div>' +
        '<div><label class="field-lbl">তারিখ</label><input id="bt-date" type="date" class="neo-input" value="' + new Date().toISOString().slice(0, 10) + '" /></div>' +
      '</div>' +
      '<label class="field-lbl">বিবরণ / চেক নং</label><input id="bt-note" class="neo-input" placeholder="ঐচ্ছিক বিবরণ" />' +
      '<button id="btn-bt-save" class="btn btn-coral" style="width:100%;margin-top:14px;">লেনদেন সংরক্ষণ করুন</button>',
      function() {
        document.getElementById('bt-type').onchange = function(e) {
          document.getElementById('bt-to-wrap').classList.toggle('hidden', e.target.value !== 'bank_transfer');
        };
        document.getElementById('btn-bt-save').onclick = async function() {
          var r = await FS.Api.call('bank_txn_add', {
            somity_id: FS.App.activeSomityId,
            tx_type: document.getElementById('bt-type').value,
            bank_id: document.getElementById('bt-bank').value,
            to_bank_id: document.getElementById('bt-to').value,
            amount: Number(document.getElementById('bt-amt').value || 0),
            tx_date: document.getElementById('bt-date').value,
            note: document.getElementById('bt-note').value.trim()
          });
          FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
          if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
        };
      }
    );
  }

  /* ==================== INVESTMENTS, LAND PARCELS (SPLIT FUNDING) & ASSET SALE ==================== */
  function renderInvestLandView(body, state, banks, bMap, aSum, canManage) {
    var assets = (state.assets || []).slice().reverse();
    var bNameMap = {};
    banks.forEach(function(b) { bNameMap[b.bank_id] = b.bank_name; });

    body.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:8px;">' +
          '<div><div class="muted">মোট সক্রিয় বিনিয়োগ (সাধারণ + FDR + জমি)</div>' +
          '<strong style="font-size:19px;color:var(--accent-blue);">' + FS.taka(aSum.totalInvested) + '</strong></div>' +
          '<span class="badge badge-green">অর্জিত লাভ: ' + FS.taka(aSum.actualProfit) + '</span>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">সাধারণ বিনিয়োগ</div><strong>' + FS.taka(aSum.invTotal) + '</strong></div>' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">সক্রিয় ব্যাংক FDR</div><strong>' + FS.taka(aSum.fdrTotal) + '</strong></div>' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">জমিতে পরিশোধিত (মূলধনী ব্যয়)</div><strong>' + FS.taka(aSum.landPaidTotal) + '</strong></div>' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">জমির আনুমানিক বাজারমূল্য</div><strong>' + FS.taka(aSum.landMarketTotal) + '</strong></div>' +
        '</div>' +
        (canManage ?
          '<div class="row-gap" style="margin-top:12px;">' +
            '<button id="btn-add-inv" class="btn btn-sm btn-coral">+ বিনিয়োগ</button>' +
            '<button id="btn-add-land" class="btn btn-sm btn-gold">+ জমি এন্ট্রি</button>' +
            '<button id="btn-add-bfdr2" class="btn btn-sm btn-blue">+ ব্যাংক FDR</button>' +
          '</div>' : '') +
      '</div>' +
      (assets.length === 0
        ? '<div class="glass-card muted-center">এখনো কোনো বিনিয়োগ, জমি বা ব্যাংক FDR এন্ট্রি হয়নি।</div>'
        : assets.map(function(a) {
            var meta = {}; try { meta = JSON.parse(a.meta_json || '{}'); } catch (e) {}
            var isLand = a.kind === 'land';
            var isFdr = a.kind === 'bank_fdr';
            var isSold = a.status === 'sold';
            var paid = Number(a.paid_amount !== undefined && a.paid_amount !== '' ? a.paid_amount : (a.principal || 0));
            var totalLandCost = isLand ? (Number(a.principal || 0) + Number(meta.reg_cost || 0) + Number(meta.other_cost || 0)) : Number(a.principal || 0);
            var landDue = isLand ? Math.max(0, totalLandCost - paid) : 0;
            var estGain = isLand ? (Number(a.market_value || 0) - totalLandCost) : 0;

            return '<div class="neo-card asset-card ' + (isSold ? 'sold' : (isLand ? 'land' : (isFdr ? 'fdr' : ''))) + '">' +
              '<div class="row-between">' +
                '<div><strong>' + FS.esc(a.title) + '</strong> <span class="badge">' + FS.esc(a.sector || a.kind) + '</span></div>' +
                '<span class="badge ' + (isSold ? '' : 'badge-green') + '">' + (isSold ? 'বিক্রিত/ভাঙানো' : 'সক্রিয়') + '</span>' +
              '</div>' +
              (isLand
                ? '<div class="muted" style="margin-top:4px;">' +
                    (meta.mouza ? 'মৌজা: ' + FS.esc(meta.mouza) + ' • ' : '') +
                    (meta.khatian ? 'খতিয়ান: ' + FS.esc(meta.khatian) + ' • ' : '') +
                    (meta.dag ? 'দাগ: ' + FS.esc(meta.dag) + ' • ' : '') +
                    (meta.size ? 'পরিমাণ: ' + FS.esc(meta.size) : '') +
                  '</div>' +
                  '<div class="muted" style="margin-top:4px;">মোট খরচ: <strong>' + FS.taka(totalLandCost) + '</strong> • পরিশোধ: <strong style="color:var(--accent-green);">' + FS.taka(paid) + '</strong> • বাকি: <strong style="color:var(--accent);">' + FS.taka(landDue) + '</strong></div>' +
                  '<div class="muted">বাজারমূল্য: ' + FS.taka(a.market_value || 0) + ' (আনুমানিক বৃদ্ধি: ' + FS.taka(estGain) + ' — বিক্রি না হওয়া পর্যন্ত লাভ নয়)</div>'
                : '<div class="muted" style="margin-top:4px;">মূলধন: <strong>' + FS.taka(paid) + '</strong> • আনুমানিক হার: ' + FS.toBn(a.expected_rate || 0) + '% • প্রকৃত লাভ/ক্ষতি: <strong>' + FS.taka(a.actual_profit || 0) + '</strong></div>' +
                  (isFdr ? '<div class="muted">ব্যাংক: ' + FS.esc(bNameMap[a.bank_id] || 'ব্যাংক') + (a.maturity_date ? ' • মেয়াদপূর্তি: ' + FS.esc(a.maturity_date) : '') + '</div>' : '')
              ) +
              (canManage && !isSold
                ? '<div class="row-gap" style="margin-top:10px;justify-content:flex-end;">' +
                    (isLand ? '<button class="btn btn-sm btn-gold" data-land-pay="' + FS.esc(a.asset_id) + '">+ বায়না / কিস্তি পেমেন্ট</button>' : '') +
                    (paid > 0 ? '<button class="btn btn-sm btn-blue" data-asset-sell="' + FS.esc(a.asset_id) + '">' + (isFdr ? 'FDR ভাঙান' : 'বিক্রয় / উত্তোলন') + '</button>' : '') +
                  '</div>'
                : '') +
            '</div>';
          }).join('')
      );

    if (document.getElementById('btn-add-inv')) document.getElementById('btn-add-inv').onclick = function() { openAddAssetModal(state, banks, 'investment'); };
    if (document.getElementById('btn-add-land')) document.getElementById('btn-add-land').onclick = function() { openAddAssetModal(state, banks, 'land'); };
    if (document.getElementById('btn-add-bfdr2')) document.getElementById('btn-add-bfdr2').onclick = function() { openAddAssetModal(state, banks, 'bank_fdr'); };

    body.querySelectorAll('[data-land-pay]').forEach(function(b) {
      b.onclick = function() { openLandPaymentModal(state, banks, b.getAttribute('data-land-pay')); };
    });
    body.querySelectorAll('[data-asset-sell]').forEach(function(b) {
      b.onclick = function() { openAssetSellModal(state, banks, b.getAttribute('data-asset-sell')); };
    });
  }

  function openAddAssetModal(state, banks, kind) {
    var bankOpts = '<option value="">-- ব্যাংক নির্বাচন --</option>' + banks.map(function(b) {
      return '<option value="' + FS.esc(b.bank_id) + '">' + FS.esc(b.bank_name) + '</option>';
    }).join('');
    var today = new Date().toISOString().slice(0, 10);

    if (kind === 'land') {
      FS.UI.openModal('নতুন জমি এন্ট্রি (আলাদা হিসাব)',
        '<div class="neo-inset muted" style="margin-bottom:8px;">জমি যোগ করলে একবারে নগদ টাকা কাটবে না — নিচে ধাপে ধাপে বায়না/কিস্তি/রেজিস্ট্রেশন পেমেন্ট এন্ট্রি করতে পারবেন।</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">জমির নাম / পরিচিতি *</label><input id="al-title" class="neo-input" placeholder="যেমন: জমি-০০১ (পশ্চিম পাড়া)" /></div>' +
          '<div><label class="field-lbl">ক্রয়ের তারিখ</label><input id="al-date" type="date" class="neo-input" value="' + today + '" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">মৌজা</label><input id="al-mouza" class="neo-input" /></div>' +
          '<div><label class="field-lbl">পরিমাণ (শতক)</label><input id="al-size" class="neo-input" placeholder="যেমন: ১০ শতক" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">খতিয়ান নম্বর</label><input id="al-khat" class="neo-input" /></div>' +
          '<div><label class="field-lbl">দাগ নম্বর</label><input id="al-dag" class="neo-input" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">ক্রয়মূল্য (৳) *</label><input id="al-price" type="number" class="neo-input" value="500000" /></div>' +
          '<div><label class="field-lbl">রেজিস্ট্রেশন খরচ (৳)</label><input id="al-reg" type="number" class="neo-input" value="0" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">অন্যান্য ক্রয় খরচ (৳)</label><input id="al-oth" type="number" class="neo-input" value="0" /></div>' +
          '<div><label class="field-lbl">বর্তমান বাজারমূল্য (৳)</label><input id="al-mkt" type="number" class="neo-input" value="500000" /></div>' +
        '</div>' +
        '<label class="field-lbl">দলিল নং / নোট</label><input id="al-note" class="neo-input" />' +
        '<button id="btn-al-save" class="btn btn-coral" style="width:100%;margin-top:14px;">জমি সংরক্ষণ করুন</button>',
        function() {
          document.getElementById('btn-al-save').onclick = async function() {
            var r = await FS.Api.call('asset_save', {
              somity_id: FS.App.activeSomityId, kind: 'land', sector: 'জমি',
              title: document.getElementById('al-title').value.trim(),
              purchase_date: document.getElementById('al-date').value,
              principal: Number(document.getElementById('al-price').value || 0),
              market_value: Number(document.getElementById('al-mkt').value || 0),
              meta: {
                mouza: document.getElementById('al-mouza').value.trim(),
                size: document.getElementById('al-size').value.trim(),
                khatian: document.getElementById('al-khat').value.trim(),
                dag: document.getElementById('al-dag').value.trim(),
                reg_cost: Number(document.getElementById('al-reg').value || 0),
                other_cost: Number(document.getElementById('al-oth').value || 0),
                note: document.getElementById('al-note').value.trim()
              }
            });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
      );
      return;
    }

    if (kind === 'bank_fdr') {
      FS.UI.openModal('ব্যাংক-লিংকড FDR (ডাবল-কাউন্ট মুক্ত)',
        '<div class="neo-inset muted" style="margin-bottom:8px;">নির্বাচিত ব্যাংক থেকে মূল টাকা কেটে FDR সম্পদে যুক্ত হবে, ফলে ব্যাংক ও FDR-এ দুবার গণনা হবে না।</div>' +
        '<label class="field-lbl">ব্যাংক অ্যাকাউন্ট</label><select id="af-bank" class="neo-select">' + bankOpts + '</select>' +
        '<label class="field-lbl">FDR নম্বর / বিবরণ *</label><input id="af-title" class="neo-input" placeholder="যেমন: FDR-2026-01" />' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">FDR মূল টাকা (৳) *</label><input id="af-amt" type="number" class="neo-input" value="100000" /></div>' +
          '<div><label class="field-lbl">বার্ষিক সুদের হার (%)</label><input id="af-rate" type="number" class="neo-input" value="9" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">খোলার তারিখ</label><input id="af-open" type="date" class="neo-input" value="' + today + '" /></div>' +
          '<div><label class="field-lbl">মেয়াদপূর্তি তারিখ</label><input id="af-mat" type="date" class="neo-input" /></div>' +
        '</div>' +
        '<button id="btn-af-save" class="btn btn-blue" style="width:100%;margin-top:14px;">ব্যাংক FDR সংরক্ষণ করুন</button>',
        function() {
          document.getElementById('btn-af-save').onclick = async function() {
            var r = await FS.Api.call('asset_save', {
              somity_id: FS.App.activeSomityId, kind: 'bank_fdr', sector: 'ব্যাংক FDR',
              bank_id: document.getElementById('af-bank').value,
              title: document.getElementById('af-title').value.trim(),
              principal: Number(document.getElementById('af-amt').value || 0),
              expected_rate: Number(document.getElementById('af-rate').value || 0),
              purchase_date: document.getElementById('af-open').value,
              maturity_date: document.getElementById('af-mat').value
            });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
      );
      return;
    }

    FS.UI.openModal('সাধারণ বিনিয়োগ এন্ট্রি',
      '<label class="field-lbl">বিনিয়োগের খাত</label>' +
      '<select id="ai-sec" class="neo-select"><option>ব্যবসায়িক প্রকল্প</option><option>স্থায়ী আমানত</option><option>সঞ্চয়ী বিনিয়োগ</option><option>অন্যান্য</option></select>' +
      '<label class="field-lbl">বিনিয়োগের বিবরণ *</label><input id="ai-title" class="neo-input" placeholder="যেমন: মৌসুমি ধান ব্যবসা প্রজেক্ট" />' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">মূলধন (৳) *</label><input id="ai-amt" type="number" class="neo-input" value="50000" /></div>' +
        '<div><label class="field-lbl">টাকার উৎস</label><select id="ai-src" class="neo-select"><option value="cash">হাতে নগদ</option><option value="bank">ব্যাংক</option><option value="bkash">বিকাশ</option><option value="nagad">নগদ অ্যাপ</option></select></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">আনুমানিক হার (%)</label><input id="ai-rate" type="number" class="neo-input" value="12" /></div>' +
        '<div><label class="field-lbl">প্রকৃত প্রাপ্ত লাভ/ক্ষতি (৳)</label><input id="ai-prof" type="number" class="neo-input" value="0" /></div>' +
      '</div>' +
      '<div class="muted" style="margin-top:6px;">আনুমানিক হার বণ্টনে যোগ হয় না — কেবল প্রকৃত প্রাপ্ত লাভ/ক্ষতিই নিট মুনাফায় যুক্ত হয়।</div>' +
      '<button id="btn-ai-save" class="btn btn-coral" style="width:100%;margin-top:14px;">বিনিয়োগ সংরক্ষণ করুন</button>',
      function() {
        document.getElementById('btn-ai-save').onclick = async function() {
          var r = await FS.Api.call('asset_save', {
            somity_id: FS.App.activeSomityId, kind: 'investment',
            sector: document.getElementById('ai-sec').value,
            title: document.getElementById('ai-title').value.trim(),
            principal: Number(document.getElementById('ai-amt').value || 0),
            source_account: document.getElementById('ai-src').value,
            expected_rate: Number(document.getElementById('ai-rate').value || 0),
            actual_profit: Number(document.getElementById('ai-prof').value || 0),
            purchase_date: today
          });
          FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
          if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
        };
      }
    );
  }

  function openLandPaymentModal(state, banks, assetId) {
    var land = (state.assets || []).find(function(x) { return x.asset_id === assetId; });
    if (!land) return;
    var bankOpts = '<option value="">-- ব্যাংক (প্রযোজ্য হলে) --</option>' + banks.map(function(b) {
      return '<option value="' + FS.esc(b.bank_id) + '">' + FS.esc(b.bank_name) + '</option>';
    }).join('');

    FS.UI.openModal('জমির বায়না / কিস্তি পেমেন্ট — ' + land.title,
      '<div class="neo-inset muted" style="margin-bottom:8px;">সমিতির নিজস্ব টাকা মূলধনী ব্যয় হিসেবে নগদ/ব্যাংক থেকে কাটবে (লাভ থেকে নয়), আর ধারের অংশ স্বয়ংক্রিয়ভাবে সমিতির দেনায় যুক্ত হবে।</div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">পেমেন্টের ধরন</label><select id="lp-type" class="neo-select"><option>বায়না</option><option>জমির মূল্য</option><option>রেজিস্ট্রেশন খরচ</option><option>অন্যান্য খরচ</option></select></div>' +
        '<div><label class="field-lbl">তারিখ</label><input id="lp-date" type="date" class="neo-input" value="' + new Date().toISOString().slice(0, 10) + '" /></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">সমিতির নিজস্ব টাকা (৳)</label><input id="lp-own" type="number" class="neo-input" value="100000" /></div>' +
        '<div><label class="field-lbl">ধার / ঋণের টাকা (৳)</label><input id="lp-bor" type="number" class="neo-input" value="0" /></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">নিজস্ব টাকার উৎস</label><select id="lp-src" class="neo-select"><option value="cash">হাতে নগদ</option><option value="bank">ব্যাংক</option><option value="bkash">বিকাশ</option></select></div>' +
        '<div><label class="field-lbl">ব্যাংক (যদি ব্যাংক হয়)</label><select id="lp-bnk" class="neo-select">' + bankOpts + '</select></div>' +
      '</div>' +
      '<label class="field-lbl">কার কাছ থেকে ধার (ধার > ০ হলে)</label><input id="lp-cred" class="neo-input" placeholder="ঋণদাতার নাম" />' +
      '<label class="field-lbl">নোট / রসিদ নং</label><input id="lp-note" class="neo-input" />' +
      '<button id="btn-lp-save" class="btn btn-coral" style="width:100%;margin-top:14px;">পেমেন্ট সংরক্ষণ করুন</button>',
      function() {
        document.getElementById('btn-lp-save').onclick = async function() {
          var r = await FS.Api.call('land_payment_add', {
            somity_id: FS.App.activeSomityId, asset_id: assetId,
            pay_type: document.getElementById('lp-type').value,
            pay_date: document.getElementById('lp-date').value,
            own_amount: Number(document.getElementById('lp-own').value || 0),
            borrow_amount: Number(document.getElementById('lp-bor').value || 0),
            source_account: document.getElementById('lp-src').value,
            bank_id: document.getElementById('lp-bnk').value,
            creditor: document.getElementById('lp-cred').value.trim(),
            note: document.getElementById('lp-note').value.trim()
          });
          FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
          if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
        };
      }
    );
  }

  function openAssetSellModal(state, banks, assetId) {
    var a = (state.assets || []).find(function(x) { return x.asset_id === assetId; });
    if (!a) return;
    var curPaid = Number(a.paid_amount !== undefined && a.paid_amount !== '' ? a.paid_amount : (a.principal || 0));
    var bankOpts = '<option value="">-- ব্যাংক (প্রযোজ্য হলে) --</option>' + banks.map(function(b) {
      return '<option value="' + FS.esc(b.bank_id) + '" ' + (b.bank_id === a.bank_id ? 'selected' : '') + '>' + FS.esc(b.bank_name) + '</option>';
    }).join('');

    FS.UI.openModal((a.kind === 'bank_fdr' ? 'FDR ভাঙানো' : 'সম্পদ বিক্রয়') + ' — ' + a.title,
      '<div class="neo-inset muted" style="margin-bottom:8px;">(প্রাপ্ত টাকা − মূলধন) পার্থক্য স্বয়ংক্রিয়ভাবে লাভ (আয়) বা ক্ষতি (খরচ) হিসেবে হিসাব হবে।</div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">বিক্রিত/ফেরত মূলধন (৳)</label><input id="as-prin" type="number" class="neo-input" value="' + curPaid + '" /></div>' +
        '<div><label class="field-lbl">প্রকৃত প্রাপ্ত টাকা (৳)</label><input id="as-proc" type="number" class="neo-input" value="' + curPaid + '" /></div>' +
      '</div>' +
      '<div id="as-pl-prev" class="pay-sim-box"></div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">টাকা কোথায় জমা হবে</label><select id="as-dest" class="neo-select"><option value="cash">হাতে নগদ</option><option value="bank" ' + (a.kind === 'bank_fdr' ? 'selected' : '') + '>ব্যাংক</option><option value="bkash">বিকাশ</option></select></div>' +
        '<div><label class="field-lbl">ব্যাংক অ্যাকাউন্ট</label><select id="as-bnk" class="neo-select">' + bankOpts + '</select></div>' +
      '</div>' +
      '<label class="field-lbl">নোট</label><input id="as-note" class="neo-input" />' +
      '<button id="btn-as-save" class="btn btn-coral" style="width:100%;margin-top:14px;">বিক্রয় / ভাঙানো নিশ্চিত করুন</button>',
      function() {
        function updPl() {
          var pl = Number(document.getElementById('as-proc').value || 0) - Number(document.getElementById('as-prin').value || 0);
          document.getElementById('as-pl-prev').innerHTML = pl >= 0
            ? 'নিট লাভ (আয় হিসেবে যোগ হবে): <strong style="color:#059669;">+' + FS.taka(pl) + '</strong>'
            : 'নিট ক্ষতি (খরচ হিসেবে বাদ যাবে): <strong style="color:var(--accent);">' + FS.taka(pl) + '</strong>';
        }
        document.getElementById('as-prin').oninput = updPl;
        document.getElementById('as-proc').oninput = updPl;
        updPl();

        document.getElementById('btn-as-save').onclick = async function() {
          var r = await FS.Api.call('asset_sell', {
            somity_id: FS.App.activeSomityId, asset_id: assetId,
            sold_principal: Number(document.getElementById('as-prin').value || 0),
            proceeds: Number(document.getElementById('as-proc').value || 0),
            dest_account: document.getElementById('as-dest').value,
            bank_id: document.getElementById('as-bnk').value,
            sale_date: new Date().toISOString().slice(0, 10),
            note: document.getElementById('as-note').value.trim()
          });
          FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
          if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
        };
      }
    );
  }
})(window);


/* === MODULE: modules/governance/index.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var subView = 'meetings'; // 'meetings' | 'shares' | 'fine' | 'committee' | 'fiscal'

  function loadImg(src) {
    return new Promise(function(resolve) {
      if (!src) return resolve(null);
      var img = new Image();
      img.onload = function() { resolve(img); };
      img.onerror = function() { resolve(null); };
      img.src = src;
    });
  }

  FS.Governance = {
    setSubView: function(v) { subView = v || 'meetings'; },

    render: function(slot, state) {
      var isAdmin = ['owner', 'admin'].indexOf(state.role) !== -1;
      var isOwner = state.role === 'owner';
      var recs = state.governance || [];

      slot.innerHTML =
        '<div class="chip-bar">' +
          '<button class="chip-btn ' + (subView === 'meetings' ? 'active' : '') + '" data-gv="meetings">সভা ও AGM</button>' +
          '<button class="chip-btn ' + (subView === 'shares' ? 'active' : '') + '" data-gv="shares">শেয়ার হস্তান্তর</button>' +
          '<button class="chip-btn ' + (subView === 'fine' ? 'active' : '') + '" data-gv="fine">জরিমানা ও মওকুফ</button>' +
          '<button class="chip-btn ' + (subView === 'committee' ? 'active' : '') + '" data-gv="committee">কমিটি ও পদবি</button>' +
          '<button class="chip-btn ' + (subView === 'fiscal' ? 'active' : '') + '" data-gv="fiscal">অর্থবছর ও NOC</button>' +
        '</div>' +
        '<div id="gov-body"></div>';

      slot.querySelectorAll('[data-gv]').forEach(function(b) {
        b.onclick = function() {
          subView = b.getAttribute('data-gv');
          FS.Governance.render(slot, state);
        };
      });

      var body = document.getElementById('gov-body');
      if (subView === 'meetings') renderMeetings(body, state, recs, isAdmin);
      else if (subView === 'shares') renderShareTransfers(body, state, recs, isAdmin);
      else if (subView === 'fine') renderFinePolicyWaivers(body, state, recs, isAdmin);
      else if (subView === 'committee') renderCommittee(body, state, isAdmin);
      else renderFiscalAndNoc(body, state, recs, isOwner);
    },

    /* ==================== EXIT SETTLEMENT CALCULATOR & DIGITAL NOC ==================== */
    openExitSettlementModal: function(state, memberId) {
      var m = (state.members || []).find(function(x) { return x.member_id === memberId; });
      if (!m) return;
      if (m.role === 'owner') return FS.UI.toast('প্রতিষ্ঠাতা (Owner) বিদায় নেওয়ার আগে Owner হস্তান্তর করুন');

      var calc = FS.LedgerCalc.compute(state);
      var principal = Math.round(calc.memberPrincipal[memberId] || 0);
      var dividend = Math.round(calc.memberDividend[memberId] || 0);
      var loanDue = 0;
      (state.loans || []).forEach(function(ln) {
        if (ln.status !== 'active' || ln.member_id !== memberId) return;
        var lm = {}; try { lm = JSON.parse(ln.meta_json || '{}'); } catch (e) {}
        if (lm.direction === 'taken') return;
        var tot = Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100);
        loanDue += Math.max(0, Math.round(tot - Number(ln.paid_amount || 0)));
      });

      FS.UI.openModal('সদস্য বিদায় ও ফাইনাল সেটেলমেন্ট — ' + m.name,
        '<div class="neo-inset" style="margin-bottom:10px;font-size:13px;">' +
          '<div class="row-between"><span>মূল সঞ্চয় (Principal):</span><strong>' + FS.taka(principal) + '</strong></div>' +
          '<div class="row-between" style="margin-top:4px;"><span>অর্জিত লভ্যাংশ (Dividend):</span><strong style="color:var(--accent-green);">+' + FS.taka(dividend) + '</strong></div>' +
          '<div class="row-between" style="margin-top:4px;"><span>চলমান ঋণ বকেয়া:</span><strong style="color:var(--accent);">-' + FS.taka(loanDue) + '</strong></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">বকেয়া ঋণ কর্তন (৳)</label><input id="ex-loan" type="number" class="neo-input" value="' + loanDue + '" /></div>' +
          '<div><label class="field-lbl">জরিমানা / অন্যান্য কর্তন (৳)</label><input id="ex-fine" type="number" class="neo-input" value="0" /></div>' +
        '</div>' +
        '<div id="ex-net-box" class="pay-sim-box" style="font-size:14px;font-weight:700;"></div>' +
        '<label class="field-lbl">পরিশোধের মাধ্যম</label>' +
        '<select id="ex-acc" class="neo-select"><option value="cash">নগদ (Cash)</option><option value="bkash">বিকাশ</option><option value="nagad">নগদ অ্যাপ</option><option value="bank">ব্যাংক</option></select>' +
        '<label class="field-lbl">মন্তব্য / রেজোলিউশন নং</label><input id="ex-note" class="neo-input" placeholder="যেমন: সদস্যের আবেদনের প্রেক্ষিতে চূড়ান্ত নিষ্পত্তি" />' +
        '<button id="btn-ex-run" class="btn btn-coral" style="width:100%;margin-top:14px;">চূড়ান্ত নিষ্পত্তি সম্পন্ন ও NOC তৈরি করুন</button>',
        function() {
          function updNet() {
            var ld = Math.max(0, Number(document.getElementById('ex-loan').value || 0));
            var fd = Math.max(0, Number(document.getElementById('ex-fine').value || 0));
            var net = Math.max(0, principal + dividend - ld - fd);
            document.getElementById('ex-net-box').textContent = 'চূড়ান্ত প্রদেয় নিট পাওনা: ' + FS.taka(net);
          }
          document.getElementById('ex-loan').oninput = updNet;
          document.getElementById('ex-fine').oninput = updNet;
          updNet();

          document.getElementById('btn-ex-run').onclick = async function() {
            var r = await FS.Api.call('exit_settlement_execute', {
              somity_id: FS.App.activeSomityId, member_id: memberId,
              principal: principal, dividend: dividend,
              loan_deduct: Number(document.getElementById('ex-loan').value || 0),
              fine_deduct: Number(document.getElementById('ex-fine').value || 0),
              account_type: document.getElementById('ex-acc').value,
              note: document.getElementById('ex-note').value.trim()
            });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok && r.noc) {
              FS.UI.closeModal();
              FS.App.refreshActive(true);
              FS.Governance.openNocCertificateModal(state, r.noc);
            }
          };
        }
      );
    },

    openNocCertificateModal: function(state, noc) {
      var st = state.settings || {};
      var comm = Array.isArray(st.committee) ? st.committee : [];
      var pres = comm.find(function(x) { return String(x.role_title || '').indexOf('সভাপতি') !== -1; });

      FS.UI.openModal('ডিজিটাল বিদায় ছাড়পত্র (NOC) — ' + noc.noc_no,
        '<div style="text-align:center;"><canvas id="noc-canvas" class="noc-canvas" width="560" height="620"></canvas></div>' +
        '<button id="btn-noc-dl" class="btn btn-coral" style="width:100%;margin-top:12px;">' + FSIcons.svg('download', 15) + ' NOC সনদ (PNG) সেভ / শেয়ার করুন</button>',
        async function() {
          var c = document.getElementById('noc-canvas');
          var ctx = c.getContext('2d');
          ctx.fillStyle = '#F8FAFC'; ctx.fillRect(0, 0, 560, 620);
          ctx.strokeStyle = '#0F5132'; ctx.lineWidth = 6; ctx.strokeRect(16, 16, 528, 588);
          ctx.strokeStyle = '#D97706'; ctx.lineWidth = 2; ctx.strokeRect(24, 24, 512, 572);

          var logo = await loadImg(st.icon_data_url || './icon-192.png');
          if (logo) ctx.drawImage(logo, 42, 40, 52, 52);

          ctx.fillStyle = '#0F5132'; ctx.font = 'bold 23px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(st.name || 'ফ্রেন্ডস সমবায় সমিতি', 285, 68);
          ctx.fillStyle = '#B45309'; ctx.font = 'bold 17px sans-serif';
          ctx.fillText('চূড়ান্ত হিসাব নিষ্পত্তি ও ছাড়পত্র (NOC)', 285, 98);
          ctx.fillStyle = '#64748B'; ctx.font = '13px sans-serif';
          ctx.fillText('নং: ' + noc.noc_no + '  •  তারিখ: ' + FS.formatDateBn(noc.settled_at), 285, 122);

          ctx.textAlign = 'left'; ctx.fillStyle = '#0F172A'; ctx.font = '16px sans-serif';
          var rows = [
            ['বিদায়ী সদস্য:', noc.member_name + ' (#' + noc.member_no + ')'],
            ['মূল জমাকৃত সঞ্চয়:', FS.taka(noc.principal)],
            ['অর্জিত লভ্যাংশ:', '+ ' + FS.taka(noc.dividend)],
            ['ঋণ বকেয়া কর্তন:', '- ' + FS.taka(noc.loan_deduct)],
            ['জরিমানা / অন্যান্য কর্তন:', '- ' + FS.taka(noc.fine_deduct)],
            ['পরিশোধের মাধ্যম:', FS.WALLET_LABELS[noc.account_type] || noc.account_type]
          ];
          var y = 175;
          rows.forEach(function(r) {
            ctx.fillStyle = '#475569'; ctx.fillText(r[0], 48, y);
            ctx.fillStyle = '#0F172A'; ctx.fillText(r[1], 265, y);
            y += 38;
          });

          ctx.fillStyle = '#DCFCE7'; ctx.fillRect(46, 408, 468, 56);
          ctx.strokeStyle = '#10B981'; ctx.lineWidth = 2; ctx.strokeRect(46, 408, 468, 56);
          ctx.fillStyle = '#059669'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('চূড়ান্ত পরিশোধিত: ' + FS.taka(noc.net_payable), 280, 444);

          ctx.fillStyle = '#334155'; ctx.font = '13px sans-serif';
          ctx.fillText('উভয় পক্ষের আর কোনো পাওনা বা দেনা অবশিষ্ট রইল না।', 280, 492);

          var seal = await loadImg(st.seal_data_url);
          if (seal) ctx.drawImage(seal, 56, 508, 72, 72);
          var sig = await loadImg(st.signature_data_url);
          if (sig) ctx.drawImage(sig, 375, 512, 124, 44);
          ctx.textAlign = 'right'; ctx.fillStyle = '#475569'; ctx.font = '12.5px sans-serif';
          ctx.fillText((pres ? (pres.role_title + ': ' + pres.name) : ('অনুমোদিত: ' + (noc.settled_by || 'এডমিন'))), 510, 578);

          document.getElementById('btn-noc-dl').onclick = function() {
            var dataUrl = c.toDataURL('image/png');
            var fname = noc.noc_no + '.png';
            if (global.FriendsBridge && typeof global.FriendsBridge.shareReceiptPng === 'function') global.FriendsBridge.shareReceiptPng(dataUrl, fname);
            else { var a = document.createElement('a'); a.href = dataUrl; a.download = fname; a.click(); }
            FS.UI.toast('ডিজিটাল NOC প্রস্তুত ✓');
          };
        }
      );
    }
  };

  function renderMeetings(body, state, recs, isAdmin) {
    var list = recs.filter(function(r) { return r.kind === 'meeting'; }).slice().reverse();
    body.innerHTML =
      '<div class="row-between" style="margin-bottom:10px;">' +
        '<strong>সভা ও রেজোলিউশন রেজিস্টার (' + FS.toBn(list.length) + ')</strong>' +
        (isAdmin ? '<button id="btn-add-meet" class="btn btn-sm btn-coral">+ নতুন সভা</button>' : '') +
      '</div>' +
      (list.length === 0
        ? '<div class="glass-card muted-center">এখনো কোনো সভা বা AGM সিদ্ধান্ত সংরক্ষণ করা হয়নি।</div>'
        : list.map(function(r) {
            var m = {}; try { m = JSON.parse(r.meta_json || '{}'); } catch (e) {}
            var bCls = r.status === 'অনুমোদিত' ? 'badge-green' : (r.status === 'প্রত্যাখ্যাত' ? 'badge-coral' : 'badge-blue');
            return '<div class="neo-card">' +
              '<div class="row-between"><strong>' + FS.esc(r.title) + '</strong><span class="badge ' + bCls + '">' + FS.esc(r.status) + '</span></div>' +
              '<div class="muted" style="margin-top:3px;">তারিখ: ' + FS.esc(r.record_date) + ' • উপস্থিতি: ' + FS.toBn(m.attendance || 0) + ' জন' + (m.proposer ? ' • প্রস্তাবক: ' + FS.esc(m.proposer) : '') + '</div>' +
              '<div class="neo-inset" style="margin-top:8px;white-space:pre-wrap;font-size:12.5px;">' + FS.esc(m.decision || '') + '</div>' +
            '</div>';
          }).join('')
      );

    if (document.getElementById('btn-add-meet')) {
      document.getElementById('btn-add-meet').onclick = function() {
        FS.UI.openModal('নতুন সভা ও রেজোলিউশন রেকর্ড',
          '<div class="grid-2">' +
            '<div><label class="field-lbl">সভা নম্বর</label><input id="mt-no" class="neo-input" value="AGM-' + FS.toBn(list.length + 1) + '" /></div>' +
            '<div><label class="field-lbl">তারিখ</label><input id="mt-date" type="date" class="neo-input" value="' + new Date().toISOString().slice(0, 10) + '" /></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">সভার ধরন</label><select id="mt-type" class="neo-select"><option>মাসিক</option><option>জরুরি</option><option>বার্ষিক সাধারণ সভা (AGM)</option></select></div>' +
            '<div><label class="field-lbl">উপস্থিত সদস্য</label><input id="mt-att" type="number" class="neo-input" value="' + (state.members || []).filter(function(x) { return x.status === 'active'; }).length + '" /></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">প্রস্তাবক ও সমর্থক</label><input id="mt-prop" class="neo-input" placeholder="নাম লিখুন" /></div>' +
            '<div><label class="field-lbl">অনুমোদন অবস্থা</label><select id="mt-st" class="neo-select"><option>অনুমোদিত</option><option>খসড়া</option><option>প্রত্যাখ্যাত</option></select></div>' +
          '</div>' +
          '<label class="field-lbl">গৃহীত সিদ্ধান্তসমূহ *</label><textarea id="mt-dec" class="neo-textarea" rows="4" placeholder="১. ...&#10;২. ..."></textarea>' +
          '<button id="btn-mt-save" class="btn btn-coral" style="width:100%;margin-top:14px;">সিদ্ধান্ত সংরক্ষণ করুন</button>',
          function() {
            document.getElementById('btn-mt-save').onclick = async function() {
              var r = await FS.Api.call('meeting_save', {
                somity_id: FS.App.activeSomityId,
                meet_no: document.getElementById('mt-no').value.trim(),
                meet_date: document.getElementById('mt-date').value,
                meet_type: document.getElementById('mt-type').value,
                attendance: Number(document.getElementById('mt-att').value || 0),
                proposer: document.getElementById('mt-prop').value.trim(),
                status: document.getElementById('mt-st').value,
                decision: document.getElementById('mt-dec').value.trim()
              });
              FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            };
          }
        );
      };
    }
  }

  function renderShareTransfers(body, state, recs, isAdmin) {
    var list = recs.filter(function(r) { return r.kind === 'share_transfer'; }).slice().reverse();
    body.innerHTML =
      '<div class="row-between" style="margin-bottom:10px;">' +
        '<strong>শেয়ার হস্তান্তর রেজিস্টার (' + FS.toBn(list.length) + ')</strong>' +
        (isAdmin ? '<button id="btn-add-sht" class="btn btn-sm btn-gold">+ শেয়ার হস্তান্তর</button>' : '') +
      '</div>' +
      (list.length === 0
        ? '<div class="glass-card muted-center">কোনো শেয়ার হস্তান্তর রেকর্ড নেই। ("সম্পন্ন" স্ট্যাটাস দিলেই মূল শেয়ার আপডেট হবে।)</div>'
        : list.map(function(r) {
            var m = {}; try { m = JSON.parse(r.meta_json || '{}'); } catch (e) {}
            return '<div class="neo-card">' +
              '<div class="row-between"><strong>' + FS.esc(r.title) + '</strong><span class="badge ' + (r.status === 'সম্পন্ন' ? 'badge-green' : 'badge-blue') + '">' + FS.esc(r.status) + '</span></div>' +
              '<div class="muted" style="margin-top:4px;">শেয়ার: <strong>' + FS.toBn(m.share_qty || 0) + '</strong> • মোট মূল্য: ' + FS.taka(m.total_value || 0) + ' • তারিখ: ' + FS.esc(r.record_date) + '</div>' +
              (m.note ? '<div class="muted">রেজোলিউশন/নোট: ' + FS.esc(r.ref_no) + ' • ' + FS.esc(m.note) + '</div>' : '') +
            '</div>';
          }).join('')
      );

    if (document.getElementById('btn-add-sht')) {
      document.getElementById('btn-add-sht').onclick = function() {
        var act = (state.members || []).filter(function(x) { return x.status === 'active'; });
        var mOpts = act.map(function(x) { return '<option value="' + FS.esc(x.member_id) + '">' + FS.esc(x.name) + ' (শেয়ার: ' + FS.toBn(x.shares || 1) + ')</option>'; }).join('');
        FS.UI.openModal('শেয়ার হস্তান্তর এন্ট্রি',
          '<label class="field-lbl">দাতা সদস্য *</label><select id="st-from" class="neo-select">' + mOpts + '</select>' +
          '<label class="field-lbl">গ্রহীতা সদস্য</label><select id="st-to" class="neo-select"><option value="">-- বহিরাগত / বাইরে হস্তান্তর --</option>' + mOpts + '</select>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">শেয়ার সংখ্যা (পূর্ণ/দশমিক)</label><input id="st-qty" type="number" step="0.01" class="neo-input" value="1" /></div>' +
            '<div><label class="field-lbl">প্রতি শেয়ার মূল্য (৳)</label><input id="st-val" type="number" class="neo-input" value="' + ((state.settings || {}).share_unit_value || 100000) + '" /></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">অবস্থা</label><select id="st-status" class="neo-select"><option>খসড়া</option><option>অনুমোদিত</option><option>সম্পন্ন</option><option>বাতিল</option></select></div>' +
            '<div><label class="field-lbl">রেজোলিউশন নং</label><input id="st-res" class="neo-input" placeholder="AGM-01" /></div>' +
          '</div>' +
          '<div class="muted" style="margin-top:6px;">সুরক্ষা: কেবল "সম্পন্ন" নির্বাচন করলেই দাতা ও গ্রহীতার মূল শেয়ার সংখ্যা স্বয়ংক্রিয়ভাবে পরিবর্তিত হবে।</div>' +
          '<button id="btn-sht-save" class="btn btn-coral" style="width:100%;margin-top:14px;">হস্তান্তর সংরক্ষণ করুন</button>',
          function() {
            document.getElementById('btn-sht-save').onclick = async function() {
              var r = await FS.Api.call('share_transfer_save', {
                somity_id: FS.App.activeSomityId,
                from_member_id: document.getElementById('st-from').value,
                to_member_id: document.getElementById('st-to').value,
                share_qty: Number(document.getElementById('st-qty').value || 0),
                share_value: Number(document.getElementById('st-val').value || 0),
                status: document.getElementById('st-status').value,
                resolution_no: document.getElementById('st-res').value.trim(),
                transfer_date: new Date().toISOString().slice(0, 10)
              });
              FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            };
          }
        );
      };
    }
  }

  function renderFinePolicyWaivers(body, state, recs, isAdmin) {
    var st = state.settings || {};
    var fp = Object.assign({ enabled: Number(st.late_fine || 0) > 0, type: 'fixed', amount: Number(st.late_fine || 50), deadline_day: Number(st.due_day || 10) }, st.fine_policy || {});
    var waivers = recs.filter(function(r) { return r.kind === 'fine_waiver'; }).slice().reverse();
    var act = (state.members || []).filter(function(x) { return x.status === 'active'; });

    body.innerHTML =
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">বিলম্ব জরিমানা নীতি</h3>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">জরিমানা চালু?</label><select id="fp-en" class="neo-select"><option value="yes" ' + (fp.enabled ? 'selected' : '') + '>চালু</option><option value="no" ' + (!fp.enabled ? 'selected' : '') + '>বন্ধ</option></select></div>' +
          '<div><label class="field-lbl">ধরন</label><select id="fp-type" class="neo-select"><option value="fixed" ' + (fp.type !== 'daily' ? 'selected' : '') + '>এককালীন নির্দিষ্ট</option><option value="daily" ' + (fp.type === 'daily' ? 'selected' : '') + '>প্রতিদিন (Daily)</option></select></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">জরিমানার পরিমাণ (৳)</label><input id="fp-amt" type="number" class="neo-input" value="' + fp.amount + '" /></div>' +
          '<div><label class="field-lbl">শেষ জমার দিন (১–২৮)</label><input id="fp-day" type="number" class="neo-input" value="' + fp.deadline_day + '" /></div>' +
        '</div>' +
        (isAdmin ? '<button id="btn-fp-save" class="btn btn-coral" style="width:100%;margin-top:12px;">জরিমানা নীতি সেভ করুন</button>' : '') +
      '</div>' +
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:8px;"><strong>সদস্যভিত্তিক জরিমানা মওকুফ (Waiver)</strong>' +
          (isAdmin ? '<button id="btn-add-fw" class="btn btn-sm btn-gold">+ মওকুফ</button>' : '') +
        '</div>' +
        (waivers.length === 0
          ? '<div class="muted-center">কোনো জরিমানা মওকুফ রেকর্ড নেই।</div>'
          : waivers.map(function(w) {
              var m = {}; try { m = JSON.parse(w.meta_json || '{}'); } catch (e) {}
              return '<div class="neo-inset row-between" style="margin-bottom:6px;font-size:12.5px;">' +
                '<div><strong>' + FS.esc(m.member_name || w.title) + '</strong> • ' + FS.toBn(m.period || w.ref_no) +
                '<div class="muted">কারণ: ' + FS.esc(m.reason || '') + '</div></div>' +
                '<span class="badge badge-green">মওকুফ ✓</span>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    if (document.getElementById('btn-fp-save')) {
      document.getElementById('btn-fp-save').onclick = async function() {
        var r = await FS.Api.call('committee_save', {
          somity_id: FS.App.activeSomityId,
          committee: st.committee || [],
          fine_policy: {
            enabled: document.getElementById('fp-en').value === 'yes',
            type: document.getElementById('fp-type').value,
            amount: Math.max(0, Number(document.getElementById('fp-amt').value || 0)),
            deadline_day: Math.max(1, Math.min(28, Number(document.getElementById('fp-day').value || 10)))
          }
        });
        FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
        if (r.ok) FS.App.refreshActive(true);
      };
    }
    if (document.getElementById('btn-add-fw')) {
      document.getElementById('btn-add-fw').onclick = function() {
        FS.UI.openModal('জরিমানা মওকুফ (Waiver) রেকর্ড',
          '<label class="field-lbl">সদস্য</label><select id="fw-mem" class="neo-select">' +
            act.map(function(x) { return '<option value="' + FS.esc(x.member_id) + '">' + FS.esc(x.name) + '</option>'; }).join('') +
          '</select>' +
          '<label class="field-lbl">মাস</label><input id="fw-per" type="month" class="neo-input" value="' + FS.curPeriod() + '" />' +
          '<label class="field-lbl">মওকুফের কারণ *</label><input id="fw-rsn" class="neo-input" placeholder="যেমন: অসুস্থতা / জরুরি পারিবারিক কারণ" />' +
          '<button id="btn-fw-save" class="btn btn-green" style="width:100%;margin-top:14px;">মওকুফ সংরক্ষণ করুন</button>',
          function() {
            document.getElementById('btn-fw-save').onclick = async function() {
              var mid = document.getElementById('fw-mem').value;
              var mem = act.find(function(x) { return x.member_id === mid; });
              var r = await FS.Api.call('fine_waiver_add', {
                somity_id: FS.App.activeSomityId, member_id: mid, member_name: mem ? mem.name : mid,
                period: document.getElementById('fw-per').value,
                reason: document.getElementById('fw-rsn').value.trim()
              });
              FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            };
          }
        );
      };
    }
  }

  function renderCommittee(body, state, isAdmin) {
    var comm = Array.isArray((state.settings || {}).committee) ? state.settings.committee : [];
    var act = (state.members || []).filter(function(x) { return x.status === 'active'; });

    body.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:10px;">' +
          '<div><strong>কার্যনির্বাহী কমিটি ও মেয়াদ</strong><div class="muted">পদবিসহ নাম রসিদ ও NOC-তে স্বয়ংক্রিয় বসবে</div></div>' +
          (isAdmin ? '<button id="btn-add-comm" class="btn btn-sm btn-coral">+ পদবি যোগ</button>' : '') +
        '</div>' +
        (comm.length === 0
          ? '<div class="muted-center">এখনো কমিটির পদবি নির্ধারণ করা হয়নি।</div>'
          : comm.map(function(c, idx) {
              return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
                '<div><span class="badge badge-blue">' + FS.esc(c.role_title) + '</span> <strong style="margin-left:4px;">' + FS.esc(c.name) + '</strong>' +
                (c.term_end ? '<div class="muted" style="margin-top:3px;">মেয়াদ শেষ: ' + FS.esc(c.term_end) + '</div>' : '') + '</div>' +
                (isAdmin ? '<button class="btn btn-sm btn-danger" data-del-comm="' + idx + '">মুছুন</button>' : '') +
              '</div>';
            }).join('')
        ) +
      '</div>';

    if (document.getElementById('btn-add-comm')) {
      document.getElementById('btn-add-comm').onclick = function() {
        FS.UI.openModal('কমিটি পদবি যুক্ত করুন',
          '<label class="field-lbl">পদবি</label><select id="cm-role" class="neo-select"><option>সভাপতি</option><option>সহ-সভাপতি</option><option>সাধারণ সম্পাদক</option><option>কোষাধ্যক্ষ</option><option>সাংগঠনিক সম্পাদক</option><option>কার্যনির্বাহী সদস্য</option></select>' +
          '<label class="field-lbl">সদস্য</label><select id="cm-mem" class="neo-select">' +
            act.map(function(x) { return '<option value="' + FS.esc(x.member_id) + '">' + FS.esc(x.name) + '</option>'; }).join('') +
          '</select>' +
          '<label class="field-lbl">কমিটির মেয়াদ শেষ (তারিখ)</label><input id="cm-end" type="date" class="neo-input" />' +
          '<button id="btn-cm-save" class="btn btn-coral" style="width:100%;margin-top:14px;">সেভ করুন</button>',
          function() {
            document.getElementById('btn-cm-save').onclick = async function() {
              var mid = document.getElementById('cm-mem').value;
              var mem = act.find(function(x) { return x.member_id === mid; });
              var next = comm.slice();
              next.push({ role_title: document.getElementById('cm-role').value, member_id: mid, name: mem ? mem.name : '', term_end: document.getElementById('cm-end').value });
              var r = await FS.Api.call('committee_save', { somity_id: FS.App.activeSomityId, committee: next });
              FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            };
          }
        );
      };
    }
    body.querySelectorAll('[data-del-comm]').forEach(function(b) {
      b.onclick = async function() {
        var idx = Number(b.getAttribute('data-del-comm'));
        var next = comm.filter(function(_, i) { return i !== idx; });
        var r = await FS.Api.call('committee_save', { somity_id: FS.App.activeSomityId, committee: next });
        FS.UI.toast(r.ok ? 'পদবি সরানো হয়েছে' : (r.error || 'ব্যর্থ'));
        if (r.ok) FS.App.refreshActive(true);
      };
    });
  }

  function renderFiscalAndNoc(body, state, recs, isOwner) {
    var locked = Array.isArray((state.settings || {}).locked_years) ? state.settings.locked_years : [];
    var nocs = recs.filter(function(r) { return r.kind === 'exit_settlement'; }).slice().reverse();
    var curYear = String(new Date().getFullYear());
    var calc = FS.LedgerCalc.compute(state);

    body.innerHTML =
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 6px;">অর্থবছর ক্লোজিং ও লক (Fiscal Year Lock)</h3>' +
        '<div class="muted" style="margin-bottom:10px;">কোনো অর্থবছর লক করে দিলে সেই বছরের কোনো লেজার এন্ট্রি ভুল করে আর পরিবর্তন বা বাতিল করা যাবে না।</div>' +
        '<div class="row-gap" style="margin-bottom:10px;">' +
          (locked.length ? locked.map(function(y) {
            return '<span class="badge badge-coral">🔒 ' + FS.toBn(y) + (isOwner ? ' <button type="button" style="border:none;background:none;color:inherit;font-weight:700;cursor:pointer;" data-fy-un="' + FS.esc(y) + '">✕</button>' : '') + '</span>';
          }).join('') : '<span class="muted">এখনো কোনো অর্থবছর লক করা হয়নি।</span>') +
        '</div>' +
        (isOwner
          ? '<div class="row-gap" style="flex-wrap:nowrap;">' +
              '<input id="fy-yr" type="number" class="neo-input" value="' + curYear + '" placeholder="2026" />' +
              '<button id="btn-fy-lock" class="btn btn-coral" style="white-space:nowrap;">অর্থবছর লক করুন</button>' +
            '</div>'
          : '') +
      '</div>' +
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">বিদায়ী সদস্যদের ডিজিটাল NOC আর্কাইভ (' + FS.toBn(nocs.length) + ')</h3>' +
        (nocs.length === 0
          ? '<div class="muted-center">সদস্য ট্যাবে গিয়ে যেকোনো সদস্যের "ম্যানেজ → বিদায় সেটেলমেন্ট (NOC)" থেকে নিষ্পত্তি করলে এখানে NOC সনদ সংরক্ষিত থাকবে।</div>'
          : nocs.map(function(n) {
              var meta = {}; try { meta = JSON.parse(n.meta_json || '{}'); } catch (e) {}
              return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
                '<div><strong>' + FS.esc(meta.member_name || n.title) + '</strong> <span class="badge">' + FS.esc(n.ref_no) + '</span>' +
                '<div class="muted">চূড়ান্ত পরিশোধ: ' + FS.taka(meta.net_payable || 0) + ' • ' + FS.esc(n.record_date) + '</div></div>' +
                '<button class="btn btn-sm btn-gold" data-open-noc="' + FS.esc(n.gov_id) + '">NOC সনদ</button>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    if (document.getElementById('btn-fy-lock')) {
      document.getElementById('btn-fy-lock').onclick = async function() {
        var r = await FS.Api.call('fiscal_year_close', {
          somity_id: FS.App.activeSomityId,
          fiscal_year: document.getElementById('fy-yr').value.trim(),
          closing_balance: calc.totalFund,
          unlock: false
        });
        FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
        if (r.ok) FS.App.refreshActive(true);
      };
    }
    body.querySelectorAll('[data-fy-un]').forEach(function(b) {
      b.onclick = async function() {
        var r = await FS.Api.call('fiscal_year_close', { somity_id: FS.App.activeSomityId, fiscal_year: b.getAttribute('data-fy-un'), unlock: true });
        FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
        if (r.ok) FS.App.refreshActive(true);
      };
    });
    body.querySelectorAll('[data-open-noc]').forEach(function(b) {
      b.onclick = function() {
        var rec = nocs.find(function(x) { return x.gov_id === b.getAttribute('data-open-noc'); });
        if (!rec) return;
        var meta = {}; try { meta = JSON.parse(rec.meta_json || '{}'); } catch (e) {}
        FS.Governance.openNocCertificateModal(state, meta);
      };
    });
  }
})(window);


/* === MODULE: modules/ledger/index.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var activeSub = 'tx';
  var txViewMode = 'history'; // 'history' | 'matrix'
  var walletFilter = 'all';
  var selectedPeriod = FS.curPeriod();
  var selectedCalDay = null;

  FS.Ledger = {
    setSubTab: function(sub) { activeSub = sub || 'tx'; },

    render: function(container, state) {
      var mods = (state.settings && state.settings.modules) || {};
      var isStaff = FS.hasPerm(state, 'can_collect');
      var isCashierPlus = FS.hasPerm(state, 'can_manage_loans');
      var isAdmin = FS.hasPerm(state, 'can_void_ledger');
      var canAudit = FS.hasPerm(state, 'can_view_audit');
      var gFlags = (FS.Auth.getAppConfig().feature_flags) || {};

      var tabs = [
        ['tx', 'কিস্তি ও জমা'],
        ['loans', 'ঋণ ও হাওলাত'],
        ['bankinvest', 'ব্যাংক ও বিনিয়োগ'],
        ['gov', 'গভর্নেন্স'],
        ['calendar', 'ক্যালেন্ডার ও রিপোর্ট']
      ];
      if (mods.investments_land === false || gFlags.enable_investments === false) {
        tabs = tabs.filter(function(t) { return t[0] !== 'bankinvest'; });
      }
      if (mods.tan_somity && gFlags.enable_tan_somity !== false) tabs.push(['tan', 'টান সমিতি']);
      if (mods.dps_fdr && gFlags.enable_dps_fdr !== false) tabs.push(['dpsfdr', 'DPS/FDR']);
      if (mods.officer_mode && gFlags.enable_officer_mode !== false) tabs.push(['officer', 'Officer']);
      if (canAudit) tabs.push(['audit', 'লভ্যাংশ ও অডিট']);

      if (!tabs.some(function(t) { return t[0] === activeSub; })) activeSub = 'tx';

      container.innerHTML =
        '<div class="seg-tabs">' +
          tabs.map(function(t) {
            return '<button class="seg-tab ' + (activeSub === t[0] ? 'active' : '') + '" data-lt="' + t[0] + '">' + t[1] + '</button>';
          }).join('') +
        '</div>' +
        '<div id="ledger-slot"></div>';

      container.querySelectorAll('[data-lt]').forEach(function(b) {
        b.onclick = function() {
          activeSub = b.getAttribute('data-lt');
          FS.Ledger.render(container, state);
        };
      });

      var slot = document.getElementById('ledger-slot');
      if (activeSub === 'tx') renderTransactionsAndMatrix(slot, state, isStaff, isAdmin);
      else if (activeSub === 'loans') renderLoans(slot, state, isStaff, isCashierPlus);
      else if (activeSub === 'bankinvest' && FS.BankInvest) FS.BankInvest.render(slot, state);
      else if (activeSub === 'gov' && FS.Governance) FS.Governance.render(slot, state);
      else if (activeSub === 'calendar') renderCalendarAndReports(slot, state);
      else if (activeSub === 'tan') renderTanSomity(slot, state, isAdmin);
      else if (activeSub === 'dpsfdr') renderDpsFdr(slot, state, isStaff);
      else if (activeSub === 'officer') renderOfficerHandover(slot, state, isStaff);
      else renderDividendAndAudit(slot, state, isAdmin);
    },

    openAddTxModal: function(state, preMemberId, preAmt, preType) {
      var activeMems = (state.members || []).filter(function(m) { return m.status === 'active'; });
      var mods = (state.settings && state.settings.modules) || {};
      var defAmt = preAmt || (state.settings && state.settings.installment_amount) || 500;
      var defType = preType || 'installment';

      FS.UI.openModal('নতুন লেনদেন এন্ট্রি',
        '<label class="field-lbl">লেনদেনের ধরন</label>' +
        '<select id="tx-type" class="neo-select">' +
          '<option value="installment" ' + (defType === 'installment' ? 'selected' : '') + '>মাসিক/সাপ্তাহিক কিস্তি</option>' +
          '<option value="deposit" ' + (defType === 'deposit' ? 'selected' : '') + '>সাধারণ সঞ্চয় জমা</option>' +
          '<option value="onetime_capital" ' + (defType === 'onetime_capital' ? 'selected' : '') + '>এককালীন মূলধন জমা (কিস্তি নয়)</option>' +
          '<option value="fine" ' + (defType === 'fine' ? 'selected' : '') + '>বিলম্ব জরিমানা</option>' +
          '<option value="withdraw" ' + (defType === 'withdraw' ? 'selected' : '') + '>সঞ্চয় উত্তোলন</option>' +
          (mods.office_finance !== false
            ? '<option value="office_income" ' + (defType === 'office_income' ? 'selected' : '') + '>সমিতির অফিস আয় (ভর্তি ফি/অন্যান্য)</option>' +
              '<option value="office_expense" ' + (defType === 'office_expense' ? 'selected' : '') + '>সমিতির অফিস ব্যয় (চা/খাতা/ভাড়া)</option>'
            : '') +
        '</select>' +
        '<label class="field-lbl">সদস্য নির্বাচন</label>' +
        '<select id="tx-mem" class="neo-select">' +
          '<option value="">-- সমিতির অফিস খাত --</option>' +
          activeMems.map(function(m) {
            return '<option value="' + FS.esc(m.member_id) + '" ' + (m.member_id === preMemberId ? 'selected' : '') + '>' + FS.esc(m.name) + ' (#' + FS.esc(FS.padMemberNo(m.member_no)) + ' • ' + FS.esc(m.area || 'সাধারণ') + ')</option>';
          }).join('') +
        '</select>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">টাকার পরিমাণ (৳)</label><input id="tx-amt" type="number" class="neo-input" value="' + defAmt + '" /></div>' +
          '<div><label class="field-lbl">মাধ্যম (ওয়ালেট)</label>' +
            '<select id="tx-acc" class="neo-select">' +
              '<option value="cash">নগদ (Cash)</option>' +
              '<option value="bkash">বিকাশ (bKash)</option>' +
              '<option value="nagad">নগদ অ্যাপ (Nagad)</option>' +
              '<option value="bank">ব্যাংক (Bank)</option>' +
            '</select></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">মাস / পিরিয়ড (YYYY-MM)</label><input id="tx-period" class="neo-input" value="' + FS.esc(selectedPeriod || FS.curPeriod()) + '" /></div>' +
          '<div style="display:flex;align-items:flex-end;padding-bottom:6px;">' +
            '<label class="row-gap" style="cursor:pointer;"><input type="checkbox" id="tx-adv" /> <span>অগ্রিম কিস্তি</span></label>' +
          '</div>' +
        '</div>' +
        '<div id="tx-inc-sec-wrap" class="hidden"><label class="field-lbl">আয়ের খাত</label><select id="tx-inc-sec" class="neo-select">' + (FS.INCOME_SECTORS || []).map(function(s) { return '<option>' + FS.esc(s) + '</option>'; }).join('') + '</select></div>' +
        '<label class="field-lbl">নোট / রেফারেন্স (ঐচ্ছিক)</label>' +
        '<input id="tx-note" class="neo-input" placeholder="যেমন: বিকাশ TrxID বা রসিদ নং" />' +
        '<div id="tx-sim-preview" class="pay-sim-box"></div>' +
        '<button id="btn-tx-save" class="btn btn-coral" style="width:100%;margin-top:14px;">সেভ করুন ও রসিদ দেখুন</button>',
        function() {
          function updateTxSim() {
            var secWrap = document.getElementById('tx-inc-sec-wrap');
            if (secWrap) secWrap.classList.toggle('hidden', document.getElementById('tx-type').value !== 'office_income');
            var box = document.getElementById('tx-sim-preview');
            if (!box) return;
            var mid = document.getElementById('tx-mem').value;
            var tp = document.getElementById('tx-type').value;
            var amt = Number(document.getElementById('tx-amt').value || 0);
            var mem = activeMems.find(function(x) { return x.member_id === mid; });
            if (!mem) { box.textContent = 'সমিতির অফিস খাতের এন্ট্রি।'; return; }
            if (tp === 'onetime_capital') { box.textContent = 'এককালীন মূলধন ' + FS.taka(amt) + ' সরাসরি মূলধন ও শেয়ারে যুক্ত হবে।'; return; }
            if (FS.SmartPay && (tp === 'installment' || tp === 'deposit')) {
              box.textContent = FS.SmartPay.simulatePayment(state, mem, amt);
            } else {
              box.textContent = FS.esc(mem.name) + ' — ' + FS.taka(amt);
            }
          }
          ['tx-mem', 'tx-type', 'tx-amt'].forEach(function(id) {
            var el = document.getElementById(id);
            if (el) el.oninput = el.onchange = updateTxSim;
          });
          updateTxSim();
          document.getElementById('btn-tx-save').onclick = async function() {
            var amt = Number(document.getElementById('tx-amt').value || 0);
            if (amt <= 0) return FS.UI.toast('সঠিক টাকার অঙ্ক দিন');
            var type = document.getElementById('tx-type').value;
            var mid = document.getElementById('tx-mem').value;
            if (['installment', 'deposit', 'onetime_capital', 'withdraw'].indexOf(type) !== -1 && !mid) {
              return FS.UI.toast('সদস্যের জমা/উত্তোলনের জন্য সদস্য নির্বাচন করুন');
            }
            var session = FS.Auth.getSession();
            var perVal = FS.normalizePeriod(document.getElementById('tx-period').value.trim() || FS.curPeriod());
            var lockedYrs = (state.settings && Array.isArray(state.settings.locked_years)) ? state.settings.locked_years : [];
            if (lockedYrs.indexOf(perVal.slice(0, 4)) !== -1) {
              return FS.UI.toast('অর্থবছর ' + FS.toBn(perVal.slice(0, 4)) + ' লক করা আছে! নতুন এন্ট্রি করা যাবে না।');
            }
            var rawNote = document.getElementById('tx-note').value.trim();
            if (type === 'office_income' && document.getElementById('tx-inc-sec')) {
              rawNote = '[' + document.getElementById('tx-inc-sec').value + '] ' + rawNote;
            }
            var payload = {
              type: type,
              member_id: mid,
              amount: amt,
              account_type: document.getElementById('tx-acc').value,
              period: document.getElementById('tx-period').value.trim() || FS.curPeriod(),
              is_advance: document.getElementById('tx-adv').checked,
              note: rawNote,
              collected_by: (session && session.user) ? session.user.name : 'এডমিন'
            };
            var res = await FS.Sync.enqueue(FS.App.activeSomityId, 'ledger_add', payload);
            FS.UI.closeModal();
            FS.UI.toast(res.ok ? 'লেনদেন সেভ ও ডাবল-এন্ট্রি আপডেট ✓' : 'অফলাইন কিউতে জমা হয়েছে (নেট এলে সিঙ্ক হবে)');
            await FS.App.refreshActive(false);

            // Auto-open Instant PNG Receipt for the newest transaction!
            if (res.ok && res.state && res.state.ledger && res.state.ledger.length && FS.Reports) {
              var newest = res.state.ledger.slice().sort(function(a, b) { return Number(b.created_at) - Number(a.created_at); })[0];
              if (newest) FS.Reports.openReceiptModal(res.state, newest);
            }
          };
        }
      );
    }
  };

  /* ==================== 1. TRANSACTIONS & MONTHLY PAID/DUE MATRIX ==================== */
  function renderTransactionsAndMatrix(slot, state, isStaff, isAdmin) {
    var calc = FS.LedgerCalc.compute(state, selectedPeriod);
    var memMap = {};
    (state.members || []).forEach(function(m) { memMap[m.member_id] = m; });

    var html =
      '<div class="row-between" style="margin-bottom:10px;">' +
        '<div class="row-gap">' +
          '<button class="chip-btn ' + (txViewMode === 'history' ? 'active' : '') + '" data-txm="history">লেনদেন ইতিহাস</button>' +
          '<button class="chip-btn ' + (txViewMode === 'matrix' ? 'active' : '') + '" data-txm="matrix">মাসিক ম্যাট্রিক্স</button>' +
        '</div>' +
        (isStaff ? '<button id="btn-new-tx" class="btn btn-sm btn-coral">' + FSIcons.svg('plus', 15) + ' এন্ট্রি</button>' : '') +
      '</div>';

    if (txViewMode === 'matrix') {
      html +=
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:10px;">' +
            '<div><strong>মাসিক আদায় ম্যাট্রিক্স</strong><div class="muted">আদায়: ' + FS.toBn(calc.collectionPct) + '% (' + FS.taka(calc.collectedMonthly) + ' / ' + FS.taka(calc.expectedMonthly) + ')</div></div>' +
            '<input id="mat-period" type="month" class="neo-input" value="' + FS.esc(selectedPeriod) + '" style="width:148px;padding:7px 10px;font-size:12.5px;" />' +
          '</div>' +
          calc.defaulters.map(function(item) {
            var m = item.member;
            return '<div class="matrix-row">' +
              '<div><strong>' + FS.esc(m.name) + '</strong> <span class="muted">#' + FS.esc(FS.padMemberNo(m.member_no)) + '</span>' +
              '<div class="muted">প্রদেয়: ' + FS.taka(item.required) + ' • বকেয়া: <strong style="color:var(--accent);">' + FS.taka(item.due) + '</strong></div></div>' +
              (isStaff ? '<button class="btn btn-sm btn-coral" data-mat-pay="' + FS.esc(m.member_id) + '" data-mat-amt="' + item.due + '">আদায়</button>' : '<span class="badge badge-coral">বকেয়া</span>') +
            '</div>';
          }).join('') +
          calc.paidMembers.map(function(item) {
            var m = item.member;
            return '<div class="matrix-row" style="opacity:0.85;">' +
              '<div><strong>' + FS.esc(m.name) + '</strong> <span class="muted">#' + FS.esc(FS.padMemberNo(m.member_no)) + '</span>' +
              '<div class="muted">পরিশোধ: ' + FS.taka(item.paid) + (item.isAdvanceCovered ? ' • অগ্রিম সমন্বয়' : '') + '</div></div>' +
              '<span class="badge badge-green">পরিশোধিত ✓</span>' +
            '</div>';
          }).join('') +
        '</div>';
    } else {
      var list = (state.ledger || []).slice().sort(function(a, b) { return Number(b.created_at) - Number(a.created_at); });
      if (walletFilter !== 'all') {
        list = list.filter(function(t) { return t.account_type === walletFilter; });
      }
      html +=
        '<div class="chip-bar">' +
          [['all', 'সব মাধ্যম'], ['cash', 'নগদ'], ['bkash', 'বিকাশ'], ['nagad', 'নগদ অ্যাপ'], ['bank', 'ব্যাংক']].map(function(w) {
            return '<button class="chip-btn ' + (walletFilter === w[0] ? 'active' : '') + '" data-wf="' + w[0] + '">' + w[1] + '</button>';
          }).join('') +
        '</div>' +
        (list.length === 0
          ? '<div class="glass-card muted-center">এই ফিল্টারে এখনো কোনো লেনদেন এন্ট্রি হয়নি।</div>'
          : list.slice(0, 80).map(function(tx) {
              var m = memMap[tx.member_id];
              var isVoid = String(tx.is_voided) === 'yes';
              var isOut = ['withdraw', 'office_expense', 'loan_disburse'].indexOf(tx.type) !== -1;
              return '<div class="neo-card" style="' + (isVoid ? 'opacity:0.5;text-decoration:line-through;' : '') + '">' +
                '<div class="row-between">' +
                  '<div>' +
                    '<div style="font-weight:700;">' + FS.esc(m ? m.name : 'সমিতি অফিস') +
                      ' <span class="badge badge-blue">' + FS.esc(FS.TX_TYPE_LABELS[tx.type] || tx.type) + '</span>' +
                      (String(tx.is_advance) === 'yes' ? ' <span class="badge badge-coral">অগ্রিম</span>' : '') +
                    '</div>' +
                    '<div class="muted" style="margin-top:3px;">' + FS.formatDateBn(tx.created_at) + ' • ' + FS.esc(FS.WALLET_LABELS[tx.account_type] || tx.account_type) +
                      (tx.period ? ' • ' + FS.toBn(tx.period) : '') + (tx.note ? ' • ' + FS.esc(tx.note) : '') + '</div>' +
                  '</div>' +
                  '<div style="text-align:right;">' +
                    '<div style="font-weight:700;font-size:15.5px;color:' + (isOut ? 'var(--accent)' : 'var(--accent-green)') + ';">' + (isOut ? '- ' : '+ ') + FS.taka(tx.amount) + '</div>' +
                    '<div class="row-gap" style="justify-content:flex-end;margin-top:6px;">' +
                      (!isVoid ? '<button class="btn btn-sm" data-rcpt="' + FS.esc(tx.tx_id) + '">' + FSIcons.svg('receipt', 13) + ' রসিদ</button>' : '<span class="badge">বাতিলকৃত</span>') +
                      (isAdmin && !isVoid ? '<button class="btn btn-sm btn-danger" data-void="' + FS.esc(tx.tx_id) + '">Undo</button>' : '') +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>';
            }).join('')
        );
    }

    slot.innerHTML = html;

    slot.querySelectorAll('[data-txm]').forEach(function(b) {
      b.onclick = function() { txViewMode = b.getAttribute('data-txm'); renderTransactionsAndMatrix(slot, state, isStaff, isAdmin); };
    });
    slot.querySelectorAll('[data-wf]').forEach(function(b) {
      b.onclick = function() { walletFilter = b.getAttribute('data-wf'); renderTransactionsAndMatrix(slot, state, isStaff, isAdmin); };
    });
    if (document.getElementById('mat-period')) {
      document.getElementById('mat-period').onchange = function(e) {
        selectedPeriod = e.target.value || FS.curPeriod();
        renderTransactionsAndMatrix(slot, state, isStaff, isAdmin);
      };
    }
    if (document.getElementById('btn-new-tx')) {
      document.getElementById('btn-new-tx').onclick = function() { FS.Ledger.openAddTxModal(state); };
    }
    slot.querySelectorAll('[data-mat-pay]').forEach(function(b) {
      b.onclick = function() { FS.Ledger.openAddTxModal(state, b.getAttribute('data-mat-pay'), Number(b.getAttribute('data-mat-amt'))); };
    });
    slot.querySelectorAll('[data-rcpt]').forEach(function(b) {
      b.onclick = function() {
        var tx = (state.ledger || []).find(function(x) { return x.tx_id === b.getAttribute('data-rcpt'); });
        if (tx && FS.Reports) FS.Reports.openReceiptModal(state, tx);
      };
    });
    slot.querySelectorAll('[data-void]').forEach(function(b) {
      b.onclick = async function() {
        var txId = b.getAttribute('data-void');
        await FS.Sync.enqueue(FS.App.activeSomityId, 'ledger_void', { tx_id: txId, reason: 'এডমিন কর্তৃক বাতিল (Audit Undo)' });
        FS.UI.toast('লেনদেন বাতিল (Void) ও অডিট লগে সংরক্ষিত হয়েছে');
        FS.App.refreshActive(false);
      };
    });
  }

  /* ==================== 2. TWO-WAY LOANS (GIVEN & TAKEN), GUARANTORS & EMI CHECKLIST ==================== */
  function renderLoans(slot, state, isStaff, isCashierPlus) {
    var calc = FS.LedgerCalc.compute(state);
    var memMap = {};
    (state.members || []).forEach(function(m) { memMap[m.member_id] = m; });
    var loans = (state.loans || []).slice().sort(function(a, b) { return Number(b.disbursed_at) - Number(a.disbursed_at); });

    slot.innerHTML =
      '<div class="neo-card" style="padding:13px;">' +
        '<div class="row-between" style="margin-bottom:8px;">' +
          '<strong>দ্বিমুখী ঋণ ও হাওলাত (' + FS.toBn(loans.length) + ')</strong>' +
          (isCashierPlus ? '<div class="row-gap" style="gap:6px;"><button id="btn-new-loan-out" class="btn btn-sm btn-coral">+ ঋণ প্রদান</button><button id="btn-new-loan-in" class="btn btn-sm btn-gold">+ ঋণ গ্রহণ</button></div>' : '') +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">সমিতির পাওনা (Given)</div><strong style="color:var(--accent-blue);">' + FS.taka(calc.totalLoansReceivable) + '</strong></div>' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">সমিতির দেনা (Taken)</div><strong style="color:var(--accent);">' + FS.taka(calc.totalLoansPayable) + '</strong></div>' +
        '</div>' +
      '</div>' +
      (loans.length === 0
        ? '<div class="glass-card muted-center">এখনো কোনো ঋণ বা হাওলাত রেকর্ড হয়নি।</div>'
        : loans.map(function(ln) {
            var lm = {}; try { lm = JSON.parse(ln.meta_json || '{}'); } catch (e) {}
            var isTaken = lm.direction === 'taken';
            var m = memMap[ln.member_id];
            var displayName = m ? m.name : (lm.party_name || ln.member_id || 'বহিরাগত');
            var totalDue = Math.round(Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100));
            var emiCount = Math.max(1, Number(ln.emi_count || 1));
            var emi = Math.round(totalDue / emiCount);
            var paid = Math.round(Number(ln.paid_amount || 0));
            var rem = Math.max(0, totalDue - paid);
            var pct = totalDue > 0 ? Math.min(100, Math.round((paid / totalDue) * 100)) : 0;

            var gIds = Array.isArray(lm.guarantors) ? lm.guarantors : [];
            var gHtml = '';
            if (!isTaken && gIds.length) {
              var gNames = gIds.map(function(gid) { return memMap[gid] ? memMap[gid].name : gid; });
              var gCover = gIds.reduce(function(acc, gid) { return acc + (calc.memberPrincipal[gid] || 0); }, 0);
              var isRisk = gCover < rem;
              gHtml = '<div class="guarantor-box ' + (isRisk ? 'risk' : '') + '">জামিনদার: <strong>' + FS.esc(gNames.join(', ')) + '</strong> • সঞ্চয় কভারেজ: <strong>' + FS.taka(gCover) + '</strong> ' + (isRisk ? '(ঝুঁকি: বকেয়ার চেয়ে কম)' : '(সুরক্ষিত ✓)') + '</div>';
            }

            var marks = Array.isArray(lm.emi_marks) ? lm.emi_marks : [];
            var emiHtml = '';
            if (emiCount > 1 && emiCount <= 24) {
              var pills = '';
              for (var ei = 1; ei <= emiCount; ei++) {
                var isP = marks.indexOf(ei) !== -1 || (paid >= ei * emi);
                pills += '<button type="button" class="emi-pill ' + (isP ? 'paid' : '') + '" data-emi-repay="' + FS.esc(ln.loan_id) + '" data-emi-idx="' + ei + '" data-emi-amt="' + Math.min(emi, rem) + '">' + (isP ? '✓ ' : '') + FS.toBn(ei) + '</button>';
              }
              emiHtml = '<div class="emi-grid">' + pills + '</div>';
            }

            return '<div class="neo-card" style="border-left:4px solid ' + (isTaken ? '#DC2626' : '#3B82F6') + ';">' +
              '<div class="row-between">' +
                '<div><strong>' + FS.esc(displayName) + '</strong> <span class="badge ' + (isTaken ? 'badge-coral' : 'badge-blue') + '">' + (isTaken ? 'সমিতির দেনা' : 'সমিতির পাওনা') + '</span></div>' +
                '<span class="badge ' + (ln.status === 'closed' ? 'badge-green' : 'badge-coral') + '">' + (ln.status === 'closed' ? 'পরিশোধিত ✓' : 'চলমান') + '</span>' +
              '</div>' +
              '<div class="muted" style="margin:5px 0 6px;">আসল: ' + FS.taka(ln.principal) + ' • হার: ' + FS.toBn(ln.profit_rate) + '% • মোট: ' + FS.taka(totalDue) + ' • কিস্তি: <strong>' + FS.taka(emi) + '</strong></div>' +
              (lm.principal_paid || lm.interest_paid ? '<div class="muted" style="margin-bottom:6px;">আসল পরিশোধ: ' + FS.taka(lm.principal_paid || 0) + ' • সুদ/চার্জ: ' + FS.taka(lm.interest_paid || 0) + '</div>' : '') +
              '<div class="neo-prog-track"><div class="neo-prog-fill" style="width:' + pct + '%;"></div></div>' +
              gHtml +
              emiHtml +
              '<div class="row-between" style="margin-top:9px;">' +
                '<span class="muted">মোট পরিশোধ: ' + FS.taka(paid) + ' • বাকি: <strong style="color:var(--accent);">' + FS.taka(rem) + '</strong></span>' +
                (isStaff && ln.status === 'active'
                  ? '<button class="btn btn-sm btn-green" data-adv-repay="' + FS.esc(ln.loan_id) + '" data-emi="' + Math.min(emi, rem) + '">আসল ও সুদ পরিশোধ</button>'
                  : '') +
              '</div>' +
            '</div>';
          }).join('')
      );

    function openAdvLoanModal(direction) {
      var isTaken = direction === 'taken';
      var activeMems = (state.members || []).filter(function(m) { return m.status === 'active'; });
      var mult = Number((state.settings || {}).max_loan_multiplier || 3);
      var mOpts = activeMems.map(function(m) {
        var sav = calc.memberPrincipal[m.member_id] || 0;
        return '<option value="' + FS.esc(m.member_id) + '">' + FS.esc(m.name) + ' (সঞ্চয়: ' + FS.taka(sav) + ' | সীমা: ' + FS.taka(sav * mult) + ')</option>';
      }).join('');

      FS.UI.openModal(isTaken ? 'সমিতি ঋণ/হাওলাত গ্রহণ (দেনা)' : 'ঋণ/হাওলাত প্রদান ও জামিনদার',
        '<label class="field-lbl">পক্ষের ধরন</label>' +
        '<select id="al-ptype" class="neo-select">' +
          '<option value="member" ' + (!isTaken ? 'selected' : '') + '>সমিতির সদস্য</option>' +
          '<option value="external" ' + (isTaken ? 'selected' : '') + '>বহিরাগত ব্যক্তি / প্রতিষ্ঠান</option>' +
        '</select>' +
        '<div id="al-mem-wrap" class="' + (isTaken ? 'hidden' : '') + '"><label class="field-lbl">সদস্য নির্বাচন</label><select id="al-mem" class="neo-select">' + mOpts + '</select></div>' +
        '<div id="al-ext-wrap" class="' + (!isTaken ? 'hidden' : '') + '"><label class="field-lbl">' + (isTaken ? 'ঋণদাতার নাম *' : 'ঋণগ্রহীতার নাম *') + '</label><input id="al-pname" class="neo-input" placeholder="পূর্ণ নাম লিখুন" /></div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">আসল টাকা (৳) *</label><input id="al-prin" type="number" class="neo-input" value="10000" /></div>' +
          '<div><label class="field-lbl">সুদ / মুনাফার হার (%)</label><input id="al-rate" type="number" class="neo-input" value="' + (isTaken ? '0' : '10') + '" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">কিস্তির সংখ্যা (EMI)</label><input id="al-emi" type="number" class="neo-input" value="' + (isTaken ? '1' : '10') + '" /></div>' +
          '<div><label class="field-lbl">অ্যাকাউন্ট মাধ্যম</label><select id="al-acc" class="neo-select"><option value="cash">নগদ</option><option value="bkash">বিকাশ</option><option value="nagad">নগদ অ্যাপ</option><option value="bank">ব্যাংক</option></select></div>' +
        '</div>' +
        (!isTaken ?
          '<div class="grid-2">' +
            '<div><label class="field-lbl">জামিনদার ১ (ঐচ্ছিক)</label><select id="al-g1" class="neo-select"><option value="">-- নেই --</option>' + mOpts + '</select></div>' +
            '<div><label class="field-lbl">জামিনদার ২ (ঐচ্ছিক)</label><select id="al-g2" class="neo-select"><option value="">-- নেই --</option>' + mOpts + '</select></div>' +
          '</div>' +
          '<div id="al-risk-box" class="guarantor-box"></div>' : '') +
        '<label class="field-lbl">বিবরণ / নোট</label><input id="al-note" class="neo-input" />' +
        '<button id="btn-al-go" class="btn btn-coral" style="width:100%;margin-top:14px;">' + (isTaken ? 'ঋণ গ্রহণ (দেনা) সেভ করুন' : 'ঋণ অনুমোদন ও বিতরণ করুন') + '</button>',
        function() {
          document.getElementById('al-ptype').onchange = function(e) {
            var ext = e.target.value === 'external';
            document.getElementById('al-mem-wrap').classList.toggle('hidden', ext);
            document.getElementById('al-ext-wrap').classList.toggle('hidden', !ext);
          };
          function updRisk() {
            var box = document.getElementById('al-risk-box');
            if (!box) return;
            var p = Number(document.getElementById('al-prin').value || 0);
            var g1 = document.getElementById('al-g1').value;
            var g2 = document.getElementById('al-g2').value;
            var cov = (g1 ? (calc.memberPrincipal[g1] || 0) : 0) + (g2 && g2 !== g1 ? (calc.memberPrincipal[g2] || 0) : 0);
            var isR = (g1 || g2) && cov < p;
            box.className = 'guarantor-box' + (isR ? ' risk' : '');
            box.textContent = (g1 || g2)
              ? ('জামিনদারদের মোট সঞ্চয় কভারেজ: ' + FS.taka(cov) + (isR ? ' — সতর্কতা: ঋণের চেয়ে কম!' : ' — ঋণ কভার করে ✓'))
              : 'জামিনদার সিলেক্ট করলে সঞ্চয় কভারেজ ঝুঁকি চেক দেখাবে।';
          }
          ['al-prin', 'al-g1', 'al-g2'].forEach(function(id) {
            var el = document.getElementById(id);
            if (el) el.oninput = el.onchange = updRisk;
          });
          updRisk();

          document.getElementById('btn-al-go').onclick = async function() {
            var pType = document.getElementById('al-ptype').value;
            var mid = pType === 'member' ? document.getElementById('al-mem').value : '';
            var mem = activeMems.find(function(x) { return x.member_id === mid; });
            var pName = pType === 'external' ? document.getElementById('al-pname').value.trim() : (mem ? mem.name : '');
            var gs = [];
            if (!isTaken) {
              var g1v = document.getElementById('al-g1').value;
              var g2v = document.getElementById('al-g2').value;
              if (g1v) gs.push(g1v);
              if (g2v && g2v !== g1v) gs.push(g2v);
            }
            var r = await FS.Api.call('loan_advanced_create', {
              somity_id: FS.App.activeSomityId,
              direction: direction, party_type: pType, member_id: mid, party_name: pName,
              principal: Number(document.getElementById('al-prin').value || 0),
              profit_rate: Number(document.getElementById('al-rate').value || 0),
              emi_count: Math.max(1, Number(document.getElementById('al-emi').value || 1)),
              account_type: document.getElementById('al-acc').value,
              guarantors: gs,
              note: document.getElementById('al-note').value.trim()
            });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
      );
    }

    function openAdvRepayModal(loanId, defAmt, emiIdx) {
      FS.UI.openModal('ঋণ পরিশোধ (আসল ও সুদ আলাদা)' + (emiIdx ? ' — কিস্তি #' + FS.toBn(emiIdx) : ''),
        '<div class="grid-2">' +
          '<div><label class="field-lbl">মূল/আসল পরিশোধ (৳)</label><input id="ar-prin" type="number" class="neo-input" value="' + defAmt + '" /></div>' +
          '<div><label class="field-lbl">সুদ / মুনাফা / চার্জ (৳)</label><input id="ar-int" type="number" class="neo-input" value="0" /></div>' +
        '</div>' +
        '<div class="muted" style="margin-top:6px;">সুদ/চার্জের অংশ আলাদাভাবে সমিতির আয় বা খরচে হিসাব হবে।</div>' +
        '<label class="field-lbl">মাধ্যম</label><select id="ar-acc" class="neo-select"><option value="cash">নগদ</option><option value="bkash">বিকাশ</option><option value="nagad">নগদ অ্যাপ</option><option value="bank">ব্যাংক</option></select>' +
        '<button id="btn-ar-save" class="btn btn-green" style="width:100%;margin-top:14px;">পরিশোধ সংরক্ষণ করুন</button>',
        function() {
          document.getElementById('btn-ar-save').onclick = async function() {
            var r = await FS.Api.call('loan_advanced_repay', {
              somity_id: FS.App.activeSomityId, loan_id: loanId,
              principal_amount: Number(document.getElementById('ar-prin').value || 0),
              interest_amount: Number(document.getElementById('ar-int').value || 0),
              account_type: document.getElementById('ar-acc').value,
              emi_index: emiIdx || 0
            });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
      );
    }

    if (document.getElementById('btn-new-loan-out')) document.getElementById('btn-new-loan-out').onclick = function() { openAdvLoanModal('given'); };
    if (document.getElementById('btn-new-loan-in')) document.getElementById('btn-new-loan-in').onclick = function() { openAdvLoanModal('taken'); };
    slot.querySelectorAll('[data-adv-repay]').forEach(function(b) {
      b.onclick = function() { openAdvRepayModal(b.getAttribute('data-adv-repay'), Number(b.getAttribute('data-emi') || 0), 0); };
    });
    slot.querySelectorAll('[data-emi-repay]').forEach(function(b) {
      b.onclick = function() {
        if (!isStaff || b.classList.contains('paid')) return;
        openAdvRepayModal(b.getAttribute('data-emi-repay'), Number(b.getAttribute('data-emi-amt') || 0), Number(b.getAttribute('data-emi-idx') || 0));
      };
    });
  }

  /* ==================== 3. CALENDAR REPORT & EXCEL / PDF EXPORTS ==================== */
  function renderCalendarAndReports(slot, state) {
    var parts = (selectedPeriod || FS.curPeriod()).split('-');
    var yr = Number(parts[0]) || new Date().getFullYear();
    var mo = Number(parts[1]) || (new Date().getMonth() + 1);
    var daysInMonth = new Date(yr, mo, 0).getDate();
    var firstDow = new Date(yr, mo - 1, 1).getDay();

    var dayTotals = {};
    var dayTxs = {};
    (state.ledger || []).forEach(function(t) {
      if (String(t.is_voided) === 'yes') return;
      var d = new Date(Number(t.created_at));
      if (d.getFullYear() === yr && (d.getMonth() + 1) === mo) {
        var dn = d.getDate();
        var isOut = ['withdraw', 'office_expense', 'loan_disburse'].indexOf(t.type) !== -1;
        dayTotals[dn] = (dayTotals[dn] || 0) + (isOut ? -Number(t.amount || 0) : Number(t.amount || 0));
        dayTxs[dn] = dayTxs[dn] || [];
        dayTxs[dn].push(t);
      }
    });

    var dayHeaders = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'].map(function(h) {
      return '<div class="cal-hdr">' + h + '</div>';
    }).join('');
    var blanks = '';
    for (var b = 0; b < firstDow; b++) blanks += '<div></div>';

    var cells = '';
    for (var day = 1; day <= daysInMonth; day++) {
      var has = !!dayTxs[day];
      var amt = dayTotals[day] || 0;
      cells += '<button type="button" class="cal-cell ' + (has ? 'has-tx' : '') + (selectedCalDay === day ? ' selected' : '') + '" data-cal-day="' + day + '">' +
        '<span class="cal-day-num">' + FS.toBn(day) + '</span>' +
        (has ? '<span class="cal-day-amt" style="color:' + (amt < 0 ? 'var(--accent)' : '#059669') + ';">' + FS.toBn(amt) + '</span>' : '') +
      '</button>';
    }

    var barItems = Object.keys(dayTotals).slice(-6).map(function(k) {
      return { label: FS.toBn(k) + ' তাং', value: Math.abs(dayTotals[k]) };
    });

    var selListHtml = '';
    if (selectedCalDay && dayTxs[selectedCalDay]) {
      var memMap = {};
      (state.members || []).forEach(function(m) { memMap[m.member_id] = m.name; });
      selListHtml = '<div class="neo-inset" style="margin-top:12px;">' +
        '<div style="font-weight:700;margin-bottom:6px;">' + FS.toBn(selectedCalDay + '/' + mo + '/' + yr) + ' তারিখের লেনদেন (' + FS.toBn(dayTxs[selectedCalDay].length) + 'টি)</div>' +
        dayTxs[selectedCalDay].map(function(t) {
          return '<div class="row-between" style="font-size:12.5px;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.18);">' +
            '<span>' + FS.esc(memMap[t.member_id] || 'অফিস') + ' (' + FS.esc(FS.TX_TYPE_LABELS[t.type] || t.type) + ')</span>' +
            '<strong>' + FS.taka(t.amount) + '</strong>' +
          '</div>';
        }).join('') +
      '</div>';
    }

    slot.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:8px;">' +
          '<strong>ক্যালেন্ডার রিপোর্ট (পঞ্জিকা)</strong>' +
          '<input id="cal-month" type="month" class="neo-input" value="' + FS.esc(selectedPeriod) + '" style="width:148px;padding:7px 10px;font-size:12.5px;" />' +
        '</div>' +
        '<div class="cal-grid">' + dayHeaders + blanks + cells + '</div>' +
        selListHtml +
      '</div>' +
      '<div class="neo-card">' +
        '<div style="font-weight:700;margin-bottom:8px;">সাম্প্রতিক দিনের লেনদেন চার্ট</div>' +
        FSCharts.renderBarChart(barItems) +
      '</div>' +
      '<div class="neo-card">' +
        '<div style="font-weight:700;margin-bottom:10px;">অফিশিয়াল রিপোর্ট ডাউনলোড ও প্রিন্ট</div>' +
        '<div class="grid-2">' +
          '<button id="btn-exp-xls" class="btn btn-green">' + FSIcons.svg('download', 15) + ' Excel (.xls)</button>' +
          '<button id="btn-exp-pdf" class="btn btn-blue">' + FSIcons.svg('receipt', 15) + ' PDF / প্রিন্ট</button>' +
        '</div>' +
        '<button id="btn-open-rc2" class="btn btn-gold" style="width:100%;margin-top:8px;">১০-ধরনের রিপোর্ট কেন্দ্র ও ১২-মাস স্টেটমেন্ট</button>' +
      '</div>';

    document.getElementById('cal-month').onchange = function(e) {
      selectedPeriod = e.target.value || FS.curPeriod();
      selectedCalDay = null;
      renderCalendarAndReports(slot, state);
    };
    slot.querySelectorAll('[data-cal-day]').forEach(function(btn) {
      btn.onclick = function() {
        selectedCalDay = Number(btn.getAttribute('data-cal-day'));
        renderCalendarAndReports(slot, state);
      };
    });
    document.getElementById('btn-exp-xls').onclick = function() { FS.Reports.exportExcel(state); };
    document.getElementById('btn-exp-pdf').onclick = function() { FS.Reports.printStatementPdf(state); };
    if (document.getElementById('btn-open-rc2')) document.getElementById('btn-open-rc2').onclick = function() { FS.Reports.openReportCenterModal(state); };
  }

  /* ==================== 4. TOGGLE MODULE: TAN SOMITY (TRANSPARENT DIGITAL DRAW) ==================== */
  function renderTanSomity(slot, state, isAdmin) {
    var draws = (state.schemes || []).filter(function(s) { return s.kind === 'tan_draw'; });
    var wonIds = draws.map(function(d) { return d.member_id; });
    var activeMems = (state.members || []).filter(function(m) { return m.status === 'active'; });
    var eligible = activeMems.filter(function(m) { return wonIds.indexOf(m.member_id) === -1; });
    var pot = activeMems.length * Number((state.settings || {}).installment_amount || 500);

    slot.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:10px;">' +
          '<div><h3 style="margin:0;">টান সমিতি (স্বচ্ছ ডিজিটাল ড্র)</h3>' +
          '<div class="muted">প্রতি পর্বের পট: ' + FS.taka(pot) + ' • বাকি যোগ্য সদস্য: ' + FS.toBn(eligible.length) + ' জন</div></div>' +
          (isAdmin && eligible.length ? '<button id="btn-run-tan" class="btn btn-sm btn-coral">' + FSIcons.svg('sparkles', 15) + ' ড্র চালান</button>' : '') +
        '</div>' +
        (draws.length === 0
          ? '<div class="muted-center">এখনো কোনো পর্বের ড্র হয়নি। এডমিন "ড্র চালান" চাপলে স্বচ্ছ হ্যাশসহ বিজয়ী নির্ধারিত হবেন।</div>'
          : draws.map(function(d, idx) {
              var meta = {}; try { meta = JSON.parse(d.meta_json || '{}'); } catch (e) {}
              return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
                '<div><strong>পর্ব ' + FS.toBn(idx + 1) + ': ' + FS.esc(d.title) + '</strong>' +
                '<div class="muted">' + FS.formatDateBn(d.created_at) + ' • যাচাই কোড: <strong>' + FS.esc(meta.hash || '-') + '</strong></div></div>' +
                '<span class="badge badge-green">' + FS.taka(d.amount) + '</span>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    if (document.getElementById('btn-run-tan')) {
      document.getElementById('btn-run-tan').onclick = async function() {
        var winner = eligible[Math.floor(Math.random() * eligible.length)];
        var roundNo = draws.length + 1;
        var verifyHash = 'TAN-R' + roundNo + '-' + Date.now().toString(36).toUpperCase().slice(-5);
        await FS.Sync.enqueue(FS.App.activeSomityId, 'scheme_upsert', {
          kind: 'tan_draw', title: winner.name, member_id: winner.member_id,
          amount: pot, meta: { round: roundNo, hash: verifyHash }
        });
        await FS.Sync.enqueue(FS.App.activeSomityId, 'chat_send', {
          channel: 'announcements',
          text: 'টান সমিতি পর্ব ' + FS.toBn(roundNo) + ' বিজয়ী: ' + winner.name + ' (' + FS.taka(pot) + ')। স্বচ্ছ যাচাই কোড: ' + verifyHash,
          is_pinned: true
        });
        FS.UI.toast('পর্ব ' + FS.toBn(roundNo) + ' বিজয়ী: ' + winner.name);
        FS.App.refreshActive(false);
      };
    }
  }

  /* ==================== 5. TOGGLE MODULE: DPS & FDR ==================== */
  function renderDpsFdr(slot, state, isStaff) {
    var list = (state.schemes || []).filter(function(s) { return s.kind === 'dps' || s.kind === 'fdr'; });
    var memMap = {};
    (state.members || []).forEach(function(m) { memMap[m.member_id] = m.name; });

    slot.innerHTML =
      '<div class="row-between" style="margin-bottom:12px;">' +
        '<strong>DPS ও FDR আমানত (' + FS.toBn(list.length) + ')</strong>' +
        (isStaff ? '<button id="btn-add-scheme" class="btn btn-sm btn-gold">+ নতুন DPS / FDR</button>' : '') +
      '</div>' +
      (list.length === 0
        ? '<div class="glass-card muted-center">কোনো DPS বা FDR চালু নেই।</div>'
        : list.map(function(sc) {
            var meta = {}; try { meta = JSON.parse(sc.meta_json || '{}'); } catch (e) {}
            var maturity = Math.round(Number(sc.amount || 0) * (1 + (Number(meta.rate || 0) / 100) * Number(meta.years || 1)));
            return '<div class="neo-card row-between">' +
              '<div><strong>' + FS.esc(sc.title) + '</strong> <span class="badge badge-blue">' + sc.kind.toUpperCase() + '</span>' +
              '<div class="muted">' + FS.esc(memMap[sc.member_id] || '') + ' • মেয়াদ: ' + FS.toBn(meta.years || 1) + ' বছর • মুনাফা: ' + FS.toBn(meta.rate || 0) + '%</div></div>' +
              '<div style="text-align:right;"><strong style="color:var(--accent-green);">' + FS.taka(sc.amount) + '</strong><div class="muted">মেয়াদান্তে: ' + FS.taka(maturity) + '</div></div>' +
            '</div>';
          }).join('')
      );

    if (document.getElementById('btn-add-scheme')) {
      document.getElementById('btn-add-scheme').onclick = function() {
        var activeMems = (state.members || []).filter(function(m) { return m.status === 'active'; });
        FS.UI.openModal('নতুন DPS / FDR যুক্ত করুন',
          '<label class="field-lbl">ধরন</label><select id="sc-kind" class="neo-select"><option value="dps">DPS (মেয়াদি কিস্তি সঞ্চয়)</option><option value="fdr">FDR (এককালীন স্থায়ী আমানত)</option></select>' +
          '<label class="field-lbl">সদস্য</label><select id="sc-mem" class="neo-select">' +
            activeMems.map(function(m) { return '<option value="' + FS.esc(m.member_id) + '">' + FS.esc(m.name) + '</option>'; }).join('') +
          '</select>' +
          '<label class="field-lbl">শিরোনাম</label><input id="sc-title" class="neo-input" placeholder="যেমন: ৫ বছর মেয়াদি DPS" />' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">মূল অঙ্ক (৳)</label><input id="sc-amt" type="number" class="neo-input" value="5000" /></div>' +
            '<div><label class="field-lbl">মেয়াদ (বছর)</label><input id="sc-yrs" type="number" class="neo-input" value="3" /></div>' +
          '</div>' +
          '<label class="field-lbl">বার্ষিক মুনাফার হার (%)</label><input id="sc-rate" type="number" class="neo-input" value="8" />' +
          '<button id="btn-sc-save" class="btn btn-coral" style="width:100%;margin-top:14px;">সেভ করুন</button>',
          function() {
            document.getElementById('btn-sc-save').onclick = async function() {
              await FS.Sync.enqueue(FS.App.activeSomityId, 'scheme_upsert', {
                kind: document.getElementById('sc-kind').value,
                member_id: document.getElementById('sc-mem').value,
                title: document.getElementById('sc-title').value.trim() || 'DPS/FDR আমানত',
                amount: Number(document.getElementById('sc-amt').value || 0),
                meta: { years: Number(document.getElementById('sc-yrs').value || 1), rate: Number(document.getElementById('sc-rate').value || 0) }
              });
              FS.UI.closeModal(); FS.UI.toast('DPS/FDR যুক্ত হয়েছে ✓'); FS.App.refreshActive(false);
            };
          }
        );
      };
    }
  }

  /* ==================== 6. TOGGLE MODULE: FIELD OFFICER COLLECTION & HANDOVER ==================== */
  function renderOfficerHandover(slot, state, isStaff) {
    var byCollector = {};
    (state.ledger || []).forEach(function(t) {
      if (String(t.is_voided) === 'yes') return;
      if (['installment', 'deposit', 'fine', 'loan_repay'].indexOf(t.type) === -1) return;
      var col = t.collected_by || 'এডমিন';
      byCollector[col] = (byCollector[col] || 0) + Number(t.amount || 0);
    });
    var handovers = (state.schemes || []).filter(function(s) { return s.kind === 'officer_handover'; });
    var handedBy = {};
    handovers.forEach(function(h) { handedBy[h.member_id] = (handedBy[h.member_id] || 0) + Number(h.amount || 0); });

    slot.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:10px;">' +
          '<div><h3 style="margin:0;">মাঠকর্মী (Officer) আদায় ও হ্যান্ডওভার</h3><div class="muted">কে কত টাকা তুলেছেন এবং ক্যাশিয়ারকে বুঝিয়ে দিয়েছেন</div></div>' +
          (isStaff ? '<button id="btn-add-ho" class="btn btn-sm btn-coral">+ হ্যান্ডওভার</button>' : '') +
        '</div>' +
        (Object.keys(byCollector).length === 0
          ? '<div class="muted-center">এখনো কোনো আদায় রেকর্ড হয়নি।</div>'
          : Object.keys(byCollector).map(function(name) {
              var col = byCollector[name];
              var ho = handedBy[name] || 0;
              var inHand = Math.max(0, col - ho);
              return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
                '<div><strong>' + FS.esc(name) + '</strong><div class="muted">মোট আদায়: ' + FS.taka(col) + ' • জমা দিয়েছেন: ' + FS.taka(ho) + '</div></div>' +
                '<span class="badge ' + (inHand > 0 ? 'badge-coral' : 'badge-green') + '">হাতে আছে: ' + FS.taka(inHand) + '</span>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    if (document.getElementById('btn-add-ho')) {
      document.getElementById('btn-add-ho').onclick = function() {
        var session = FS.Auth.getSession();
        var defName = (session && session.user) ? session.user.name : '';
        FS.UI.openModal('ক্যাশিয়ারের কাছে টাকা হস্তান্তর (Handover)',
          '<label class="field-lbl">মাঠকর্মী / আদায়কারীর নাম</label><input id="ho-name" class="neo-input" value="' + FS.esc(defName) + '" />' +
          '<label class="field-lbl">হস্তান্তরকৃত টাকার পরিমাণ (৳)</label><input id="ho-amt" type="number" class="neo-input" value="1000" />' +
          '<label class="field-lbl">গ্রহীতা / নোট</label><input id="ho-note" class="neo-input" placeholder="যেমন: ক্যাশিয়ার করিম ভাইয়ের কাছে বুঝিয়ে দেওয়া হলো" />' +
          '<button id="btn-ho-save" class="btn btn-green" style="width:100%;margin-top:14px;">হ্যান্ডওভার রেকর্ড করুন</button>',
          function() {
            document.getElementById('btn-ho-save').onclick = async function() {
              var amt = Number(document.getElementById('ho-amt').value || 0);
              if (amt <= 0) return FS.UI.toast('সঠিক পরিমাণ দিন');
              await FS.Sync.enqueue(FS.App.activeSomityId, 'scheme_upsert', {
                kind: 'officer_handover',
                member_id: document.getElementById('ho-name').value.trim(),
                title: document.getElementById('ho-note').value.trim() || 'ক্যাশ হ্যান্ডওভার',
                amount: amt
              });
              FS.UI.closeModal(); FS.UI.toast('হ্যান্ডওভার রেকর্ড সম্পন্ন ✓'); FS.App.refreshActive(false);
            };
          }
        );
      };
    }
  }

  /* ==================== 7. SEPARATE CAPITAL/DIVIDEND LEDGER, OPENING CASH & AUDIT LOG ==================== */
  function renderDividendAndAudit(slot, state, isAdmin) {
    var c = FS.LedgerCalc.compute(state);
    var totalShares = c.activeMembers.reduce(function(acc, m) {
      var st = FS.SmartPay ? FS.SmartPay.computeMemberStatus(state, m) : { effectiveShares: Math.max(1, Number(m.shares || 1)) };
      return acc + Math.max(0.0001, Number(st.effectiveShares || 1));
    }, 0) || 1;
    var totalPrincipalAll = c.activeMembers.reduce(function(acc, m) { return acc + Math.max(0, c.memberPrincipal[m.member_id] || 0); }, 0);
    var suggestedPerShare = Math.max(0, Math.floor(c.netProfit / totalShares));
    var profitPerLakh = totalPrincipalAll > 0 ? Math.round((c.netProfit / totalPrincipalAll) * 100000) : 0;
    var logs = (state.audit || []).slice().reverse().slice(0, 35);

    var divRowsHtml = c.activeMembers.map(function(m) {
      var prin = Math.round(c.memberPrincipal[m.member_id] || 0);
      var divEarned = Math.round(c.memberDividend[m.member_id] || 0);
      var mst = FS.SmartPay ? FS.SmartPay.computeMemberStatus(state, m) : { effectiveShares: m.shares || 1 };
      var estDiv = Math.max(0, Math.round(Number(mst.effectiveShares || 1) * suggestedPerShare));
      return '<tr>' +
        '<td><strong>' + FS.esc(m.name) + '</strong></td>' +
        '<td>' + FS.taka(prin) + '</td>' +
        '<td>' + FS.toBn(mst.effectiveShares) + '</td>' +
        '<td style="color:var(--accent-green);">' + FS.taka(divEarned) + '</td>' +
        '<td><strong>' + FS.taka(prin + divEarned) + '</strong><div class="muted">সম্ভাব্য: +' + FS.taka(estDiv) + '</div></td>' +
      '</tr>';
    }).join('');

    slot.innerHTML =
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">মূলধন বনাম লভ্যাংশ (আলাদা লেজার)</h3>' +
        '<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
          '<div class="row-between"><span>বণ্টনযোগ্য নিট মুনাফা</span><strong>' + FS.taka(c.netProfit) + '</strong></div>' +
          '<div class="row-between" style="margin-top:4px;"><span>মোট সক্রিয় শেয়ার</span><strong>' + FS.toBn(Number(totalShares.toFixed(2))) + ' টি</strong></div>' +
          '<div class="row-between" style="margin-top:4px;"><span>প্রতি শেয়ারে সম্ভাব্য লাভ</span><strong style="color:var(--accent-green);">' + FS.taka(suggestedPerShare) + '</strong></div>' +
          '<div class="row-between" style="margin-top:4px;"><span>প্রতি ১ লক্ষ টাকা জমায় লাভ</span><strong style="color:var(--accent-blue);">' + FS.taka(profitPerLakh) + '</strong></div>' +
        '</div>' +
        '<div class="tbl-wrap" style="margin-bottom:12px;"><table class="neo-table">' +
          '<thead><tr><th>সদস্য</th><th>মূল জমা</th><th>শেয়ার</th><th>লভ্যাংশ</th><th>মোট পাওনা</th></tr></thead>' +
          '<tbody>' + (divRowsHtml || '<tr><td colspan="5" class="muted-center">কোনো সক্রিয় সদস্য নেই</td></tr>') + '</tbody>' +
        '</table></div>' +
        (isAdmin
          ? '<div class="row-gap">' +
              '<input id="div-per-share" type="number" class="neo-input" style="flex:1;" value="' + suggestedPerShare + '" placeholder="প্রতি শেয়ারে ৳" />' +
              '<button id="btn-div-run" class="btn btn-gold">সব সদস্যকে বণ্টন করুন</button>' +
            '</div>'
          : '') +
      '</div>' +
      (isAdmin ?
        '<div class="neo-card">' +
          '<h3 style="margin:0 0 6px;">প্রারম্ভিক হাতে নগদ (Opening Cash)</h3>' +
          '<div class="muted" style="margin-bottom:8px;">সমিতি অ্যাপে শুরুর তারিখে হাতে থাকা প্রকৃত নগদ টাকা এখানে একবার সেট করুন।</div>' +
          '<div class="row-gap" style="flex-wrap:nowrap;">' +
            '<input id="op-cash-inp" type="number" class="neo-input" value="' + (c.openingCash || 0) + '" />' +
            '<button id="btn-op-cash-save" class="btn btn-blue" style="white-space:nowrap;">সেভ করুন</button>' +
          '</div>' +
        '</div>' : '') +
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:8px;"><h3 style="margin:0;">অডিট ও সুরক্ষা লগ (' + FS.toBn(logs.length) + ')</h3><div class="row-gap" style="gap:6px;"><button id="btn-aud-tools" class="btn btn-sm btn-blue">৫-পয়েন্ট চেক</button><button id="btn-aud-csv" class="btn btn-sm btn-gold">অডিট CSV</button></div></div>' +
        (logs.length === 0
          ? '<div class="muted-center">কোনো অডিট লগ নেই</div>'
          : logs.map(function(a) {
              return '<div class="neo-inset" style="margin-bottom:6px;font-size:12px;">' +
                '<div class="row-between"><strong>' + FS.esc(a.action) + '</strong><span class="muted">' + FS.formatDateBn(a.created_at) + '</span></div>' +
                '<div class="muted">' + FS.esc(a.actor_name) + ' • টার্গেট: ' + FS.esc(a.target_id || '-') + '</div>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    if (document.getElementById('btn-div-run')) {
      document.getElementById('btn-div-run').onclick = async function() {
        var ps = Number(document.getElementById('div-per-share').value || 0);
        if (ps <= 0) return FS.UI.toast('প্রতি শেয়ারের লভ্যাংশ ০-এর বেশি দিন');
        await FS.Sync.enqueue(FS.App.activeSomityId, 'dividend_distribute', { per_share_amount: ps, period: FS.curPeriod() });
        FS.UI.toast('লভ্যাংশ আলাদা লেজারে সকল সক্রিয় সদস্যের অ্যাকাউন্টে যোগ হয়েছে ✓');
        FS.App.refreshActive(false);
      };
    }
    if (document.getElementById('btn-aud-tools')) document.getElementById('btn-aud-tools').onclick = function() { FS.ProTools.openSecurityAuditToolsModal(state); };
    if (document.getElementById('btn-aud-csv')) document.getElementById('btn-aud-csv').onclick = function() { FS.Reports.exportAuditCsv(state); };
    if (document.getElementById('btn-op-cash-save')) {
      document.getElementById('btn-op-cash-save').onclick = async function() {
        var val = Math.max(0, Number(document.getElementById('op-cash-inp').value || 0));
        var r = await FS.Api.call('committee_save', { somity_id: FS.App.activeSomityId, committee: (state.settings || {}).committee || [], opening_cash: val });
        FS.UI.toast(r.ok ? 'প্রারম্ভিক হাতে নগদ সেভ হয়েছে ✓' : (r.error || 'ব্যর্থ'));
        if (r.ok) FS.App.refreshActive(true);
      };
    }
  }
})(window);


/* === MODULE: modules/chat/index.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  var topMode = 'rooms'; // 'recent' | 'rooms' | 'dm'
  var activeChannel = 'general';
  var activeDmPeer = null; // { user_id, name, member_no }
  var replyTarget = null;
  var searchText = '';
  var mediaRecorder = null;
  var recChunks = [];
  var isRecording = false;
  var lastContainer = null;

  var QUICK_EMOJIS = ['👍', '❤️', '😂', '🔥', '👏'];
  var QUICK_CHIPS = ['আসসালামু আলাইকুম', 'কিস্তি পাঠিয়ে দিয়েছি ✓', 'ধন্যবাদ', 'মিটিং কবে?', 'আমি একমত 👍'];

  function formatTimeBn(ts) {
    if (!ts) return '';
    var d = new Date(Number(ts));
    if (isNaN(d.getTime())) return '';
    var h = d.getHours();
    var m = String(d.getMinutes()).padStart(2, '0');
    var ampm = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12 || 12;
    return FS.formatDateBn(ts) + ', ' + FS.toBn(h12 + ':' + m) + ' ' + ampm;
  }

  function parseJsonSafe(raw) {
    if (!raw) return null;
    try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return null; }
  }

  function makeDmChannel(uidA, uidB) {
    var pair = [String(uidA || ''), String(uidB || '')].sort();
    return 'dm::' + pair[0] + '::' + pair[1];
  }

  function displayMsgText(somityId, m) {
    if (!m || !m.text) return '';
    var ch = String(m.channel || '');
    if ((ch.indexOf('dm::') === 0 || ch.indexOf('dm_') === 0) && FS.DmCrypto && FS.DmCrypto.isEncrypted(m.text)) {
      return FS.DmCrypto.decrypt(somityId, ch, m.text);
    }
    return String(m.text || '');
  }

  function getClearedMap(uid, sid) {
    return FS.Store.getTenant(uid, sid, 'chat_cleared_ts', {});
  }
  function setClearedForChannel(uid, sid, ch, ts) {
    var m = getClearedMap(uid, sid);
    m[ch] = ts;
    FS.Store.setTenant(uid, sid, 'chat_cleared_ts', m);
  }

  function getRoomMeta(state) {
    var session = FS.Auth.getSession();
    var uid = session && session.user ? session.user.user_id : '';
    var sid = FS.App.activeSomityId;
    var isAdmin = FS.hasPerm(state, 'can_post_notice');
    var isCommittee = ['owner', 'admin', 'cashier', 'auditor'].indexOf(state.role) !== -1 || FS.hasPerm(state, 'can_view_audit');
    var isDm = topMode === 'dm' && !!activeDmPeer;
    var curChan = isDm ? makeDmChannel(uid, activeDmPeer.user_id) : activeChannel;
    if (!isDm && curChan === 'admin_room' && !isCommittee) curChan = activeChannel = 'general';
    var canWrite = isDm || curChan === 'general' || (curChan === 'announcements' && isAdmin) || (curChan === 'admin_room' && isCommittee);
    return { uid: uid, sid: sid, isAdmin: isAdmin, isCommittee: isCommittee, isDm: isDm, curChan: curChan, canWrite: canWrite };
  }

  function buildMessagesHtml(state, rm) {
    var allMsgs = (state.chat || []).slice().sort(function(a, b) {
      return Number(a.created_at || 0) - Number(b.created_at || 0);
    });
    var activeMemsCount = (state.members || []).filter(function(m) { return m.status === 'active'; }).length || 1;
    var clearedBefore = Number(getClearedMap(rm.uid, rm.sid)[rm.curChan] || 0);

    var msgMap = {};
    allMsgs.forEach(function(m) { msgMap[m.msg_id] = m; });

    var filtered = allMsgs.filter(function(m) {
      if (clearedBefore > 0 && Number(m.created_at || 0) <= clearedBefore) return false;
      if (!rm.isDm && rm.curChan === 'polls') {
        if (!m.poll_json) return false;
      } else {
        if (m.channel !== rm.curChan) return false;
      }
      if (searchText) {
        var q = searchText.toLowerCase();
        var plain = displayMsgText(rm.sid, m).toLowerCase();
        return plain.indexOf(q) !== -1 || String(m.sender_name || '').toLowerCase().indexOf(q) !== -1;
      }
      return true;
    });

    var pinnedInChannel = filtered.filter(function(m) { return m.is_pinned === 'yes'; }).slice(-1)[0];

    var listHtml = filtered.length ? filtered.map(function(m) {
      var mine = m.sender_id === rm.uid;
      var isNotice = m.channel === 'announcements';
      var plainText = displayMsgText(rm.sid, m);
      var isReceiptCard = plainText.indexOf('[রসিদ]') === 0;
      var poll = parseJsonSafe(m.poll_json);
      var meta = parseJsonSafe(m.meta_json) || {};

      var replyHtml = '';
      if (m.reply_to && msgMap[m.reply_to]) {
        var orig = msgMap[m.reply_to];
        var origPlain = displayMsgText(rm.sid, orig);
        replyHtml = '<div class="chat-reply-quote"><strong>' + FS.esc(orig.sender_name) + '</strong>: ' + FS.esc(origPlain.slice(0, 90)) + '</div>';
      }

      var mediaHtml = '';
      if (meta.media_type === 'image' && meta.media_url) {
        mediaHtml = '<img src="' + FS.esc(meta.media_url) + '" class="chat-media-img" alt="ছবি" />';
      } else if (meta.media_type === 'audio' && meta.media_url) {
        mediaHtml = '<audio controls class="chat-audio" src="' + FS.esc(meta.media_url) + '"></audio>';
      }

      var pollHtml = '';
      if (poll && Array.isArray(poll.options)) {
        var votes = poll.votes || {};
        var totalVotes = Object.keys(votes).length;
        var myVoteIdx = votes.hasOwnProperty(rm.uid) ? Number(votes[rm.uid]) : -1;
        pollHtml = '<div style="margin-top:8px;">' +
          poll.options.map(function(opt, idx) {
            var cnt = Object.keys(votes).filter(function(u) { return Number(votes[u]) === idx; }).length;
            var pct = totalVotes > 0 ? Math.round((cnt / totalVotes) * 100) : 0;
            var votedMe = myVoteIdx === idx;
            return '<button type="button" class="poll-opt-btn ' + (votedMe ? 'voted' : '') + '" data-vote-msg="' + FS.esc(m.msg_id) + '" data-vote-opt="' + idx + '">' +
              '<span class="poll-opt-fill" style="width:' + pct + '%;"></span>' +
              '<span class="poll-opt-inner"><span>' + (votedMe ? '✓ ' : '') + FS.esc(opt) + '</span><span>' + FS.toBn(cnt) + ' (' + FS.toBn(pct) + '%)</span></span>' +
            '</button>';
          }).join('') +
          '<div class="muted" style="margin-top:6px;text-align:right;">মোট ভোট: ' + FS.toBn(totalVotes) + ' / ' + FS.toBn(activeMemsCount) + ' জন</div>' +
        '</div>';
      }

      var reacts = meta.reactions || {};
      var reactKeys = Object.keys(reacts).filter(function(ek) { return Array.isArray(reacts[ek]) && reacts[ek].length > 0; });
      var reactBarHtml = reactKeys.length ? (
        '<div class="react-bar">' +
          reactKeys.map(function(ek) {
            var arr = reacts[ek];
            var iReacted = arr.indexOf(rm.uid) !== -1;
            return '<button type="button" class="react-chip ' + (iReacted ? 'mine' : '') + '" data-react-msg="' + FS.esc(m.msg_id) + '" data-react-emo="' + FS.esc(ek) + '">' + ek + ' ' + FS.toBn(arr.length) + '</button>';
          }).join('') +
        '</div>'
      ) : '';

      var bodyHtml = isReceiptCard
        ? '<div class="chat-receipt-card"><div style="font-weight:700;color:#059669;margin-bottom:3px;">' + FSIcons.svg('receipt', 14) + ' শেয়ারকৃত ডিজিটাল রসিদ</div><div>' + FS.esc(plainText.replace('[রসিদ]', '').trim()) + '</div></div>'
        : (plainText ? '<div style="white-space:pre-wrap;word-break:break-word;">' + FS.esc(plainText) + '</div>' : '');

      var statusTick = mine ? (m._pending ? ' 🕒' : ' ✓') : '';
      var encLock = (rm.isDm && FS.DmCrypto && FS.DmCrypto.isEncrypted(m.text)) ? ' 🔒' : '';

      return '<div class="chat-bubble ' + (mine ? 'mine' : '') + (isNotice ? ' notice' : '') + '" style="' + (m._pending ? 'opacity:0.78;' : '') + '">' +
        '<div class="chat-meta row-between">' +
          '<span>' + FS.esc(m.sender_name) + (m.is_pinned === 'yes' ? ' • পিন্ড' : '') + encLock + '</span>' +
          '<span>' + formatTimeBn(m.created_at) + statusTick + '</span>' +
        '</div>' +
        replyHtml + bodyHtml + mediaHtml + pollHtml + reactBarHtml +
        (!m._pending ?
          '<div class="chat-bubble-actions">' +
            '<button type="button" class="chat-act-link" data-react-pick="' + FS.esc(m.msg_id) + '">😊+</button>' +
            (rm.canWrite ? '<button type="button" class="chat-act-link" data-reply-id="' + FS.esc(m.msg_id) + '">রিপ্লাই</button>' : '') +
            (rm.isAdmin && !rm.isDm ? '<button type="button" class="chat-act-link" data-pin-id="' + FS.esc(m.msg_id) + '" data-pin-next="' + (m.is_pinned === 'yes' ? '0' : '1') + '">' + (m.is_pinned === 'yes' ? 'আনপিন' : 'পিন') + '</button>' : '') +
          '</div>' : '') +
      '</div>';
    }).join('') : '<div class="muted-center">এই চ্যানেলে এখনো কোনো বার্তা নেই।</div>';

    return { listHtml: listHtml, msgMap: msgMap, pinnedInChannel: pinnedInChannel, clearedBefore: clearedBefore };
  }

  function bindMessageActions(scrollEl, state, rm, msgMap) {
    if (!scrollEl) return;
    scrollEl.querySelectorAll('[data-reply-id]').forEach(function(btn) {
      btn.onclick = function() {
        var m = msgMap[btn.getAttribute('data-reply-id')];
        if (!m) return;
        replyTarget = { msg_id: m.msg_id, sender_name: m.sender_name, text: displayMsgText(rm.sid, m) };
        if (lastContainer) FS.Chat.render(lastContainer, state);
        var inp = document.getElementById('chat-input');
        if (inp) inp.focus();
      };
    });
    scrollEl.querySelectorAll('[data-pin-id]').forEach(function(btn) {
      btn.onclick = async function() {
        await FS.Sync.enqueueChatFast(rm.sid, 'chat_pin', { msg_id: btn.getAttribute('data-pin-id'), is_pinned: btn.getAttribute('data-pin-next') === '1' }, null);
        FS.UI.toast('পিন আপডেট হয়েছে ✓');
      };
    });
    scrollEl.querySelectorAll('[data-react-msg]').forEach(function(btn) {
      btn.onclick = async function() {
        await FS.Sync.enqueueChatFast(rm.sid, 'chat_react', { msg_id: btn.getAttribute('data-react-msg'), emoji: btn.getAttribute('data-react-emo') }, null);
      };
    });
    scrollEl.querySelectorAll('[data-react-pick]').forEach(function(btn) {
      btn.onclick = function() {
        var mid = btn.getAttribute('data-react-pick');
        FS.UI.openModal('রিঅ্যাকশন দিন',
          '<div class="row-gap" style="justify-content:center;gap:12px;padding:10px 0;">' +
            QUICK_EMOJIS.map(function(e) {
              return '<button type="button" class="btn" style="font-size:22px;padding:10px 14px;" data-pick-e="' + e + '">' + e + '</button>';
            }).join('') +
          '</div>',
          function(root) {
            root.querySelectorAll('[data-pick-e]').forEach(function(eb) {
              eb.onclick = async function() {
                FS.UI.closeModal();
                await FS.Sync.enqueueChatFast(rm.sid, 'chat_react', { msg_id: mid, emoji: eb.getAttribute('data-pick-e') }, null);
              };
            });
          }
        );
      };
    });
    scrollEl.querySelectorAll('[data-vote-msg]').forEach(function(btn) {
      btn.onclick = async function() {
        await FS.Sync.enqueueChatFast(rm.sid, 'poll_vote', { msg_id: btn.getAttribute('data-vote-msg'), option_index: Number(btn.getAttribute('data-vote-opt')) }, null);
        FS.UI.toast('আপনার ভোট গৃহীত হয়েছে ✓');
      };
    });
  }

  FS.Chat = {
    setChannel: function(ch) {
      topMode = 'rooms';
      activeChannel = ch || 'general';
      activeDmPeer = null;
      replyTarget = null;
    },

    // Updates ONLY #chat-scroll in place so keyboard focus & input text NEVER break during send/poll/search!
    updateMessagesInPlace: function(state) {
      var scrollEl = document.getElementById('chat-scroll');
      if (!scrollEl || !state) return;
      var rm = getRoomMeta(state);
      FS.Chat.markSeen(rm.uid, rm.sid, state);
      var built = buildMessagesHtml(state, rm);
      scrollEl.innerHTML = built.listHtml;
      scrollEl.scrollTop = scrollEl.scrollHeight;
      bindMessageActions(scrollEl, state, rm, built.msgMap);

      var pinSlot = document.getElementById('chat-pin-slot');
      if (pinSlot) {
        pinSlot.innerHTML = built.pinnedInChannel
          ? ('<div class="chat-pinned-strip"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong style="color:var(--accent);">পিন্ড: </strong>' + FS.esc(displayMsgText(rm.sid, built.pinnedInChannel).slice(0, 95)) + '</div><span class="badge badge-coral">পিন</span></div>')
          : '';
      }
      if (FS.App && typeof FS.App.updateUnreadBadge === 'function') FS.App.updateUnreadBadge();
    },

    getUnreadCount: function(userId, somityId, state) {
      if (!userId || !somityId || !state) return 0;
      var lastSeen = Number(FS.Store.getTenant(userId, somityId, 'last_chat_seen_ts', 0));
      var msgs = state.chat || [];
      if (lastSeen === 0) return 0;
      return msgs.filter(function(m) {
        return Number(m.created_at || 0) > lastSeen && m.sender_id !== userId;
      }).length;
    },

    markSeen: function(userId, somityId, state) {
      if (!userId || !somityId || !state) return;
      var maxTs = (state.chat || []).reduce(function(acc, m) {
        return Math.max(acc, Number(m.created_at || 0));
      }, Date.now());
      FS.Store.setTenant(userId, somityId, 'last_chat_seen_ts', maxTs);
    },

    openNotificationArchiveModal: function(state) {
      var session = FS.Auth.getSession();
      var uid = session && session.user ? session.user.user_id : '';
      var sid = FS.App.activeSomityId;
      var seenSet = FS.Store.getTenant(uid, sid, 'notif_seen_ids', {});
      var filterCat = 'all';

      function buildItems() {
        var out = [];
        (state.chat || []).forEach(function(m) {
          if (m.channel === 'announcements' || m.is_pinned === 'yes' || m.poll_json) {
            out.push({
              id: 'N_CH_' + m.msg_id,
              cat: 'notice',
              title: (m.channel === 'announcements' ? 'অফিশিয়াল নোটিশ' : 'পিন্ড বার্তা / পোল') + ' • ' + m.sender_name,
              body: displayMsgText(sid, m),
              ts: Number(m.created_at || 0)
            });
          }
        });
        (state.audit || []).slice(-35).forEach(function(a) {
          out.push({
            id: 'N_AU_' + a.audit_id,
            cat: 'audit',
            title: a.action + ' • ' + (a.actor_name || ''),
            body: 'টার্গেট: ' + (a.target_id || '-'),
            ts: Number(a.created_at || 0)
          });
        });
        return out.sort(function(a, b) { return b.ts - a.ts; });
      }

      FS.UI.openModal('পূর্ণ নোটিফিকেশন আর্কাইভ',
        '<div class="row-between" style="margin-bottom:8px;">' +
          '<div class="chip-bar" style="padding:0;">' +
            '<button class="chip-btn active" data-nf="all">সব</button>' +
            '<button class="chip-btn" data-nf="unread">অপঠিত</button>' +
            '<button class="chip-btn" data-nf="notice">নোটিশ/পোল</button>' +
            '<button class="chip-btn" data-nf="audit">অডিট</button>' +
          '</div>' +
          '<button id="btn-nf-markall" class="btn btn-sm btn-green">সব পঠিত</button>' +
        '</div>' +
        '<div id="nf-list-box" style="max-height:55vh;overflow-y:auto;"></div>',
        function(root) {
          var allItems = buildItems();
          function draw() {
            var list = allItems.filter(function(it) {
              if (filterCat === 'unread') return !seenSet[it.id];
              if (filterCat === 'notice') return it.cat === 'notice';
              if (filterCat === 'audit') return it.cat === 'audit';
              return true;
            });
            var box = document.getElementById('nf-list-box');
            box.innerHTML = list.length ? list.map(function(it) {
              var isUnread = !seenSet[it.id];
              return '<div class="neo-inset" style="margin-bottom:7px;cursor:pointer;' + (isUnread ? 'border-left:4px solid var(--accent);' : 'opacity:0.8;') + '" data-nf-read="' + FS.esc(it.id) + '">' +
                '<div class="row-between"><strong style="font-size:12.5px;">' + FS.esc(it.title) + '</strong><span class="muted">' + formatTimeBn(it.ts) + '</span></div>' +
                '<div class="muted" style="margin-top:3px;">' + FS.esc(String(it.body).slice(0, 140)) + '</div>' +
              '</div>';
            }).join('') : '<div class="muted-center">এই ফিল্টারে কোনো নোটিফিকেশন নেই।</div>';

            box.querySelectorAll('[data-nf-read]').forEach(function(el) {
              el.onclick = function() {
                seenSet[el.getAttribute('data-nf-read')] = Date.now();
                FS.Store.setTenant(uid, sid, 'notif_seen_ids', seenSet);
                draw();
              };
            });
          }
          draw();
          root.querySelectorAll('[data-nf]').forEach(function(b) {
            b.onclick = function() {
              filterCat = b.getAttribute('data-nf');
              root.querySelectorAll('[data-nf]').forEach(function(x) { x.classList.toggle('active', x === b); });
              draw();
            };
          });
          document.getElementById('btn-nf-markall').onclick = function() {
            allItems.forEach(function(it) { seenSet[it.id] = Date.now(); });
            FS.Store.setTenant(uid, sid, 'notif_seen_ids', seenSet);
            FS.UI.toast('সব নোটিফিকেশন পঠিত হিসেবে চিহ্নিত ✓');
            draw();
          };
        }
      );
    },

    render: function(container, state) {
      lastContainer = container;
      var gFlags = (FS.Auth.getAppConfig().feature_flags) || {};
      if (gFlags.enable_chat === false) {
        container.innerHTML = '<div class="neo-card muted-center">চ্যাট মডিউলটি বর্তমানে অ্যাপ অ্যাডমিন কর্তৃক বন্ধ রাখা হয়েছে।</div>';
        return;
      }

      var rm = getRoomMeta(state);
      FS.Chat.markSeen(rm.uid, rm.sid, state);
      if (FS.App && typeof FS.App.updateUnreadBadge === 'function') FS.App.updateUnreadBadge();

      var allMsgs = (state.chat || []).slice().sort(function(a, b) {
        return Number(a.created_at || 0) - Number(b.created_at || 0);
      });
      var soundOn = FS.getChatSound();

      var headerHtml =
        '<div class="seg-tabs">' +
          '<button class="seg-tab ' + (topMode === 'recent' ? 'active' : '') + '" data-ctop="recent">রিসেন্ট</button>' +
          '<button class="seg-tab ' + (topMode === 'rooms' ? 'active' : '') + '" data-ctop="rooms">সমিতি রুম</button>' +
          '<button class="seg-tab ' + (topMode === 'dm' ? 'active' : '') + '" data-ctop="dm">১-টু-১ মেসেজ</button>' +
        '</div>' +
        '<div class="row-between" style="margin-bottom:8px;gap:6px;">' +
          '<input id="chat-search" class="neo-input" value="' + FS.esc(searchText) + '" placeholder="বার্তা বা নাম খুঁজুন..." style="padding:8px 12px;font-size:12.5px;" />' +
          '<button id="btn-notif-arch" class="btn btn-sm btn-gold" style="white-space:nowrap;">' + FSIcons.svg('bell', 14) + ' আর্কাইভ</button>' +
          '<button id="btn-chat-sound" class="btn btn-sm" style="white-space:nowrap;">' + (soundOn ? '🔊' : '🔇') + '</button>' +
        '</div>';

      if (topMode === 'recent') {
        renderRecentThreads(container, state, headerHtml, allMsgs, rm);
      } else if (topMode === 'dm' && !activeDmPeer) {
        renderDmDirectory(container, state, headerHtml, allMsgs, rm);
      } else {
        renderActiveRoom(container, state, headerHtml, rm);
      }
    }
  };

  function bindCommonHeader(container, state, isRoomView) {
    container.querySelectorAll('[data-ctop]').forEach(function(b) {
      b.onclick = function() {
        topMode = b.getAttribute('data-ctop');
        if (topMode !== 'dm') activeDmPeer = null;
        replyTarget = null;
        FS.Chat.render(container, state);
      };
    });
    var sInp = document.getElementById('chat-search');
    if (sInp) {
      sInp.oninput = function(e) {
        searchText = e.target.value;
        if (isRoomView) {
          var latestState = FS.Store.getSomityState(FS.Auth.getSession().user.user_id, FS.App.activeSomityId);
          FS.Chat.updateMessagesInPlace(latestState);
        } else {
          FS.Chat.render(container, state);
          var refocus = document.getElementById('chat-search');
          if (refocus) { refocus.focus(); refocus.setSelectionRange(searchText.length, searchText.length); }
        }
      };
    }
    var nBtn = document.getElementById('btn-notif-arch');
    if (nBtn) nBtn.onclick = function() { FS.Chat.openNotificationArchiveModal(state); };
    var sndBtn = document.getElementById('btn-chat-sound');
    if (sndBtn) {
      sndBtn.onclick = function() {
        var next = !FS.getChatSound();
        FS.setChatSound(next);
        if (next) FS.playChime();
        FS.UI.toast(next ? 'চ্যাট সাউন্ড চালু' : 'চ্যাট মিউট করা হয়েছে');
        FS.Chat.render(container, state);
      };
    }
  }

  function renderRecentThreads(container, state, headerHtml, allMsgs, rm) {
    var memByUid = {};
    (state.members || []).forEach(function(m) { if (m.user_id) memByUid[m.user_id] = m; });

    var threadMap = {};
    allMsgs.forEach(function(m) {
      var ch = String(m.channel || 'general');
      if (ch === 'admin_room' && !rm.isCommittee) return;
      threadMap[ch] = m;
    });

    var threads = Object.keys(threadMap).map(function(ch) {
      var last = threadMap[ch];
      var title = ch === 'general' ? 'সমিতি গ্রুপ চ্যাট'
        : (ch === 'announcements' ? 'অফিশিয়াল নোটিশ বোর্ড'
        : (ch === 'admin_room' ? 'কমিটি রুম' : 'ব্যক্তিগত চ্যাট'));
      var dmPeer = null;
      if (ch.indexOf('dm::') === 0 || ch.indexOf('dm_') === 0) {
        var parts = ch.indexOf('dm::') === 0 ? ch.split('::') : [];
        var meta0 = parseJsonSafe(last.meta_json) || {};
        var otherUid = parts.length === 3 ? (parts[1] === rm.uid ? parts[2] : parts[1]) : (last.sender_id === rm.uid ? (meta0.dm_to_id || '') : last.sender_id);
        if (!otherUid || otherUid === rm.uid) return null; // Never show self-DM thread
        var pm = memByUid[otherUid];
        title = pm ? pm.name : (last.sender_id === rm.uid ? (meta0.dm_to_name || 'সদস্য') : last.sender_name);
        dmPeer = { user_id: otherUid, name: title, member_no: pm ? pm.member_no : '-' };
      }
      return { ch: ch, title: title, last: last, dmPeer: dmPeer };
    }).filter(Boolean).sort(function(a, b) { return Number(b.last.created_at || 0) - Number(a.last.created_at || 0); });

    if (searchText) {
      var q = searchText.toLowerCase();
      threads = threads.filter(function(t) {
        return t.title.toLowerCase().indexOf(q) !== -1 || displayMsgText(rm.sid, t.last).toLowerCase().indexOf(q) !== -1;
      });
    }

    container.innerHTML = headerHtml +
      (threads.length === 0
        ? '<div class="neo-card muted-center">এখনো কোনো সাম্প্রতিক চ্যাট থ্রেড নেই।</div>'
        : threads.map(function(t) {
            var isDm = !!t.dmPeer;
            var prevTxt = displayMsgText(rm.sid, t.last) || 'মিডিয়া বার্তা';
            return '<div class="neo-card row-between" style="cursor:pointer;padding:13px;" data-open-thr="' + FS.esc(t.ch) + '">' +
              '<div style="overflow:hidden;">' +
                '<div><strong>' + FS.esc(t.title) + '</strong> ' + (isDm ? '<span class="badge badge-blue">🔒 DM</span>' : '<span class="badge">রুম</span>') + '</div>' +
                '<div class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:3px;">' +
                  FS.esc(t.last.sender_name) + ': ' + FS.esc(prevTxt.slice(0, 65)) +
                '</div>' +
              '</div>' +
              '<span class="muted" style="white-space:nowrap;font-size:11px;">' + FS.formatDateBn(t.last.created_at) + '</span>' +
            '</div>';
          }).join('')
      );

    bindCommonHeader(container, state, false);
    container.querySelectorAll('[data-open-thr]').forEach(function(el) {
      el.onclick = function() {
        var ch = el.getAttribute('data-open-thr');
        var found = threads.find(function(x) { return x.ch === ch; });
        if (found && found.dmPeer) {
          topMode = 'dm';
          activeDmPeer = found.dmPeer;
        } else {
          topMode = 'rooms';
          activeChannel = ch;
          activeDmPeer = null;
        }
        FS.Chat.render(container, state);
      };
    });
  }

  function renderDmDirectory(container, state, headerHtml, allMsgs, rm) {
    var peers = (state.members || []).filter(function(m) {
      return m.status === 'active' && m.user_id && m.user_id !== rm.uid;
    });
    if (searchText) {
      var q = searchText.toLowerCase();
      peers = peers.filter(function(m) {
        return String(m.name || '').toLowerCase().indexOf(q) !== -1 || String(m.phone || '').indexOf(q) !== -1;
      });
    }

    container.innerHTML = headerHtml +
      '<div class="neo-card" style="padding:13px;">' +
        '<strong>ব্যক্তিগত (১-টু-১) মেসেজের জন্য সদস্য বাছুন (' + FS.toBn(peers.length) + ')</strong>' +
        '<div class="muted" style="margin-bottom:10px;">🔒 ১-টু-১ ব্যক্তিগত মেসেজ এনক্রিপ্টেড অবস্থায় সংরক্ষিত থাকে — অন্য কোনো সদস্য বা শিট থেকে এটি পড়া যায় না।</div>' +
        (peers.length === 0
          ? '<div class="muted-center">অ্যাপে যুক্ত অন্য কোনো সক্রিয় সদস্য এখনো নেই।</div>'
          : peers.map(function(m) {
              var dmCh = makeDmChannel(rm.uid, m.user_id);
              var cnt = allMsgs.filter(function(x) { return x.channel === dmCh; }).length;
              return '<div class="neo-inset row-between" style="margin-bottom:8px;cursor:pointer;" data-dm-uid="' + FS.esc(m.user_id) + '">' +
                '<div><strong>' + FS.esc(m.name) + ' <span class="muted">#' + FS.esc(FS.padMemberNo(m.member_no)) + '</span></strong>' +
                '<div class="muted">' + FS.esc(FS.ROLE_LABELS[m.role] || m.role) + ' • ' + FS.toBn(m.phone) + '</div></div>' +
                '<span class="badge badge-blue">' + (cnt > 0 ? FS.toBn(cnt) + ' বার্তা' : 'মেসেজ →') + '</span>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    bindCommonHeader(container, state, false);
    container.querySelectorAll('[data-dm-uid]').forEach(function(el) {
      el.onclick = function() {
        var peer = peers.find(function(x) { return x.user_id === el.getAttribute('data-dm-uid'); });
        if (!peer || peer.user_id === rm.uid) return;
        activeDmPeer = { user_id: peer.user_id, name: peer.name, member_no: peer.member_no };
        replyTarget = null;
        FS.Chat.render(container, state);
      };
    });
  }

  function renderActiveRoom(container, state, headerHtml, rm) {
    var built = buildMessagesHtml(state, rm);

    var roomSubTabsHtml = '';
    if (rm.isDm) {
      roomSubTabsHtml =
        '<div class="glass-card row-between" style="padding:10px 13px;margin-bottom:10px;">' +
          '<div><strong>' + FS.esc(activeDmPeer.name) + '</strong> <span class="badge badge-blue">🔒 এনক্রিপ্টেড DM</span></div>' +
          '<div class="row-gap" style="gap:6px;">' +
            '<button id="btn-dm-back" class="btn btn-sm">← তালিকা</button>' +
            '<button id="btn-chat-clr" class="btn btn-sm">ক্লিয়ার</button>' +
          '</div>' +
        '</div>';
    } else {
      var tabs = [['general', 'গ্রুপ'], ['announcements', 'নোটিশ'], ['polls', 'ভোট']];
      if (rm.isCommittee) tabs.push(['admin_room', 'কমিটি']);
      roomSubTabsHtml =
        '<div class="row-between" style="margin-bottom:8px;gap:6px;">' +
          '<div class="chip-bar" style="padding:0;flex:1;">' +
            tabs.map(function(t) {
              return '<button class="chip-btn ' + (rm.curChan === t[0] ? 'active' : '') + '" data-ch="' + t[0] + '">' + t[1] + '</button>';
            }).join('') +
          '</div>' +
          '<button id="btn-chat-clr" class="btn btn-sm">' + (built.clearedBefore > 0 ? 'রিসেট' : 'ক্লিয়ার') + '</button>' +
        '</div>';
    }

    var pinnedStripHtml = built.pinnedInChannel ? (
      '<div class="chat-pinned-strip"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong style="color:var(--accent);">পিন্ড: </strong>' + FS.esc(displayMsgText(rm.sid, built.pinnedInChannel).slice(0, 95)) + '</div><span class="badge badge-coral">পিন</span></div>'
    ) : '';

    var replyBarHtml = replyTarget ? (
      '<div class="chat-reply-bar"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong>' + FS.esc(replyTarget.sender_name) + '</strong>-এর উত্তরে: ' + FS.esc(String(replyTarget.text || '').slice(0, 55)) + '</div><button type="button" id="btn-cancel-reply" class="btn btn-sm" style="padding:3px 9px;">✕</button></div>'
    ) : '';

    var composerHtml = '';
    if (!rm.isDm && rm.curChan === 'polls') {
      composerHtml = rm.isAdmin
        ? '<button id="btn-new-poll" class="btn btn-coral" style="width:100%;margin-top:12px;">' + FSIcons.svg('poll', 16) + ' নতুন পোল / ভোট তৈরি করুন</button>'
        : '<div class="neo-inset muted-center" style="margin-top:10px;">উপরের যেকোনো অপশনে ট্যাপ করে আপনার ভোট দিন।</div>';
    } else if (rm.canWrite) {
      composerHtml = replyBarHtml +
        '<div class="chat-quick-chips">' +
          QUICK_CHIPS.map(function(qc) {
            return '<button type="button" class="chip-btn" style="padding:4px 10px;font-size:11px;" data-qchip-txt="' + FS.esc(qc) + '">' + FS.esc(qc) + '</button>';
          }).join('') +
        '</div>' +
        '<div class="chat-composer">' +
          '<input id="chat-photo-inp" type="file" accept="image/*" class="hidden" />' +
          '<button type="button" id="btn-chat-photo" class="btn btn-icon" title="ছবি পাঠান">📷</button>' +
          '<button type="button" id="btn-chat-voice" class="btn btn-icon ' + (isRecording ? 'rec-btn-active' : '') + '" title="ভয়েস মেসেজ">🎤</button>' +
          (rm.curChan === 'general' ? '<button type="button" id="btn-share-rcpt-pick" class="btn btn-icon" title="রসিদ শেয়ার">' + FSIcons.svg('receipt', 16) + '</button>' : '') +
          '<input id="chat-input" class="neo-input" placeholder="' + (rm.isDm ? (activeDmPeer.name + '-কে লিখুন...') : (rm.curChan === 'announcements' ? 'অফিশিয়াল নোটিশ লিখুন...' : 'বার্তা লিখুন...')) + '" />' +
          '<button type="button" id="btn-chat-send" class="btn btn-coral">' + FSIcons.svg('send', 16) + '</button>' +
        '</div>';
    } else {
      composerHtml = '<div class="neo-inset muted-center" style="margin-top:10px;">অফিশিয়াল নোটিশ বোর্ডে শুধু এডমিন পোস্ট করতে পারবেন।</div>';
    }

    container.innerHTML = headerHtml + roomSubTabsHtml +
      '<div class="neo-card" style="padding:13px;">' +
        '<div id="chat-pin-slot">' + pinnedStripHtml + '</div>' +
        '<div class="chat-list" id="chat-scroll">' + built.listHtml + '</div>' +
        composerHtml +
      '</div>';

    var scrollEl = document.getElementById('chat-scroll');
    if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight;

    bindCommonHeader(container, state, true);
    bindMessageActions(scrollEl, state, rm, built.msgMap);

    if (document.getElementById('btn-dm-back')) {
      document.getElementById('btn-dm-back').onclick = function() { activeDmPeer = null; FS.Chat.render(container, state); };
    }
    if (document.getElementById('btn-chat-clr')) {
      document.getElementById('btn-chat-clr').onclick = function() {
        if (built.clearedBefore > 0) {
          setClearedForChannel(rm.uid, rm.sid, rm.curChan, 0);
          FS.UI.toast('ক্লিয়ার করা চ্যাট ফিরিয়ে আনা হয়েছে ✓');
        } else {
          setClearedForChannel(rm.uid, rm.sid, rm.curChan, Date.now());
          FS.UI.toast('শুধু আপনার ডিভাইস থেকে এই চ্যাট ক্লিয়ার করা হয়েছে');
        }
        FS.Chat.render(container, state);
      };
    }

    container.querySelectorAll('[data-ch]').forEach(function(b) {
      b.onclick = function() { activeChannel = b.getAttribute('data-ch'); replyTarget = null; FS.Chat.render(container, state); };
    });
    if (document.getElementById('btn-cancel-reply')) {
      document.getElementById('btn-cancel-reply').onclick = function() { replyTarget = null; FS.Chat.render(container, state); };
    }

    async function sendPayload(extra) {
      if (rm.isDm && (!activeDmPeer || activeDmPeer.user_id === rm.uid)) {
        return FS.UI.toast('নিজেকে নিজে ব্যক্তিগত মেসেজ পাঠানো যাবে না');
      }
      var rId = replyTarget ? replyTarget.msg_id : '';
      var hadReply = !!replyTarget;
      replyTarget = null;
      if (hadReply) {
        var rBar = container.querySelector('.chat-reply-bar');
        if (rBar) rBar.remove();
      }

      var rawText = String((extra && extra.text) || '');
      var wireText = rawText;
      var isEnc = false;
      if (rm.isDm && rawText && FS.DmCrypto) {
        wireText = FS.DmCrypto.encrypt(rm.sid, rm.curChan, rawText);
        isEnc = true;
      }

      var payload = Object.assign({
        channel: rm.curChan,
        reply_to: rId,
        is_pinned: (!rm.isDm && rm.curChan === 'announcements')
      }, extra || {}, { text: wireText, encrypted: isEnc });

      if (rm.isDm && activeDmPeer) {
        payload.dm_to_id = activeDmPeer.user_id;
        payload.dm_to_name = activeDmPeer.name;
      }

      var optMeta = { reactions: {} };
      if (payload.media_type && payload.media_url) {
        optMeta.media_type = payload.media_type;
        optMeta.media_url = payload.media_url;
      }
      if (rm.isDm && activeDmPeer) {
        optMeta.dm_to_id = activeDmPeer.user_id;
        optMeta.dm_to_name = activeDmPeer.name;
        optMeta.encrypted = isEnc;
      }

      // 0ms Optimistic UI render + fast 1-tab sync (no redundant double refreshActive!)
      await FS.Sync.enqueueChatFast(rm.sid, 'chat_send', payload, {
        channel: rm.curChan,
        text: wireText,
        reply_to: rId,
        poll_json: payload.poll ? JSON.stringify(payload.poll) : '',
        is_pinned: payload.is_pinned ? 'yes' : 'no',
        meta_json: JSON.stringify(optMeta)
      });
    }

    container.querySelectorAll('[data-qchip-txt]').forEach(function(b) {
      b.onclick = function() { sendPayload({ text: b.getAttribute('data-qchip-txt') }); };
    });

    var sendBtn = document.getElementById('btn-chat-send');
    var chatInput = document.getElementById('chat-input');
    function doSend() {
      if (!chatInput) return;
      var txt = chatInput.value.trim();
      if (!txt) return;
      chatInput.value = '';
      chatInput.focus();
      sendPayload({ text: txt });
    }
    if (sendBtn) sendBtn.onclick = doSend;
    if (chatInput) chatInput.onkeydown = function(e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); } };

    var phBtn = document.getElementById('btn-chat-photo');
    var phInp = document.getElementById('chat-photo-inp');
    if (phBtn && phInp) {
      phBtn.onclick = function() { phInp.click(); };
      phInp.onchange = async function(e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var imgUrl = await FS.UI.compressImageFile(f, 320);
        await sendPayload({ text: '📷 ছবি', media_type: 'image', media_url: imgUrl });
        FS.UI.toast('ছবি পাঠানো হয়েছে ✓');
      };
    }

    var vBtn = document.getElementById('btn-chat-voice');
    if (vBtn) {
      vBtn.onclick = async function() {
        if (isRecording && mediaRecorder) {
          isRecording = false;
          try { mediaRecorder.stop(); } catch (e) {}
          vBtn.classList.remove('rec-btn-active');
          return;
        }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !global.MediaRecorder) {
          return FS.UI.toast('এই ডিভাইসে ভয়েস রেকর্ডিং সাপোর্ট নেই');
        }
        try {
          var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          recChunks = [];
          mediaRecorder = new MediaRecorder(stream, { audioBitsPerSecond: 16000 });
          mediaRecorder.ondataavailable = function(ev) { if (ev.data && ev.data.size > 0) recChunks.push(ev.data); };
          mediaRecorder.onstop = function() {
            stream.getTracks().forEach(function(t) { t.stop(); });
            var blob = new Blob(recChunks, { type: 'audio/webm' });
            if (blob.size > 38000) {
              FS.UI.toast('ভয়েস নোটটি বড় হয়ে গেছে (সর্বোচ্চ ১৫ সেকেন্ড রেকর্ড করুন)');
              return;
            }
            var rd = new FileReader();
            rd.onload = function() {
              sendPayload({ text: '🎤 ভয়েস মেসেজ', media_type: 'audio', media_url: rd.result });
              FS.UI.toast('ভয়েস মেসেজ পাঠানো হয়েছে ✓');
            };
            rd.readAsDataURL(blob);
          };
          isRecording = true;
          vBtn.classList.add('rec-btn-active');
          mediaRecorder.start();
          FS.UI.toast('রেকর্ডিং শুরু (আবার 🎤 চাপলে থামবে — সর্বোচ্চ ১৫ সেকেন্ড)');
          setTimeout(function() { if (isRecording && mediaRecorder) { isRecording = false; try { mediaRecorder.stop(); } catch (e) {} } }, 15000);
        } catch (err) {
          FS.UI.toast('মাইক্রোফোন অনুমতি পাওয়া যায়নি');
        }
      };
    }

    if (document.getElementById('btn-share-rcpt-pick')) {
      document.getElementById('btn-share-rcpt-pick').onclick = function() { openShareReceiptPicker(state); };
    }
    if (document.getElementById('btn-new-poll')) {
      document.getElementById('btn-new-poll').onclick = openCreatePollModal;
    }
  }

  function openShareReceiptPicker(state) {
    var memMap = {};
    (state.members || []).forEach(function(m) { memMap[m.member_id] = m; });
    var txs = (state.ledger || []).filter(function(t) { return String(t.is_voided) !== 'yes'; })
      .sort(function(a, b) { return Number(b.created_at) - Number(a.created_at); }).slice(0, 12);

    FS.UI.openModal('সাম্প্রতিক রসিদ চ্যাটে শেয়ার করুন',
      txs.length === 0
        ? '<div class="muted-center">শেয়ার করার মতো কোনো লেনদেন এখনো নেই।</div>'
        : txs.map(function(tx) {
            var m = memMap[tx.member_id] || { name: 'সমিতি অফিস', member_no: '-' };
            return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
              '<div><strong>' + FS.esc(m.name) + '</strong> • ' + FS.taka(tx.amount) +
              '<div class="muted">' + FS.esc(FS.TX_TYPE_LABELS[tx.type] || tx.type) + ' • ' + FS.formatDateBn(tx.created_at) + '</div></div>' +
              '<button class="btn btn-sm btn-gold" data-pick-tx="' + FS.esc(tx.tx_id) + '">শেয়ার</button>' +
            '</div>';
          }).join(''),
      function(root) {
        root.querySelectorAll('[data-pick-tx]').forEach(function(b) {
          b.onclick = async function() {
            var tx = txs.find(function(x) { return x.tx_id === b.getAttribute('data-pick-tx'); });
            if (!tx) return;
            var m = memMap[tx.member_id] || { name: 'সমিতি অফিস', member_no: '-' };
            var txt = '[রসিদ] ' + m.name + ' (#' + FS.padMemberNo(m.member_no) + ') • ' + (FS.TX_TYPE_LABELS[tx.type] || tx.type) + ': ' + FS.taka(tx.amount) + ' (' + (FS.WALLET_LABELS[tx.account_type] || tx.account_type) + ') • নং: ' + tx.tx_id;
            FS.UI.closeModal();
            await FS.Sync.enqueueChatFast(FS.App.activeSomityId, 'chat_send', { channel: 'general', text: txt }, { channel: 'general', text: txt });
            FS.UI.toast('রসিদ চ্যাটে শেয়ার হয়েছে ✓');
          };
        });
      }
    );
  }

  function openCreatePollModal() {
    FS.UI.openModal('নতুন পোল / ভোট তৈরি করুন',
      '<label class="field-lbl">ভোটের বিষয় / প্রস্তাবনা *</label><input id="pl-q" class="neo-input" placeholder="যেমন: আগামী মাস থেকে কিস্তি ১,০০০ টাকা করা হোক?" />' +
      '<label class="field-lbl">অপশন ১ *</label><input id="pl-o1" class="neo-input" value="হ্যাঁ, একমত" />' +
      '<label class="field-lbl">অপশন ২ *</label><input id="pl-o2" class="neo-input" value="না, আগেরটাই থাকুক" />' +
      '<label class="field-lbl">অপশন ৩ (ঐচ্ছিক)</label><input id="pl-o3" class="neo-input" placeholder="মিটিংয়ে আলোচনা করা হোক" />' +
      '<label class="field-lbl">অপশন ৪ (ঐচ্ছিক)</label><input id="pl-o4" class="neo-input" placeholder="ঐচ্ছিক অপশন" />' +
      '<button id="btn-pl-save" class="btn btn-coral" style="width:100%;margin-top:14px;">ভোট চালু করুন</button>',
      function() {
        document.getElementById('btn-pl-save').onclick = async function() {
          var q = document.getElementById('pl-q').value.trim();
          if (q.length < 3) return FS.UI.toast('ভোটের বিষয় লিখুন');
          var opts = ['pl-o1', 'pl-o2', 'pl-o3', 'pl-o4'].map(function(id) { return document.getElementById(id).value.trim(); }).filter(Boolean);
          if (opts.length < 2) return FS.UI.toast('কমপক্ষে ২টি অপশন দিন');
          var pollObj = { options: opts, votes: {} };
          FS.UI.closeModal();
          await FS.Sync.enqueueChatFast(FS.App.activeSomityId, 'chat_send',
            { channel: 'general', text: 'ভোট: ' + q, poll: pollObj, is_pinned: true },
            { channel: 'general', text: 'ভোট: ' + q, poll_json: JSON.stringify(pollObj), is_pinned: 'yes' }
          );
          FS.UI.toast('নতুন ভোট চালু হয়েছে ✓');
        };
      }
    );
  }
})(window);


/* === MODULE: modules/reports/index.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  function loadImg(src) {
    return new Promise(function(resolve) {
      if (!src) return resolve(null);
      var img = new Image();
      img.onload = function() { resolve(img); };
      img.onerror = function() { resolve(null); };
      img.src = src;
    });
  }

  FS.Reports = {
    openReceiptModal: function(state, tx) {
      var m = (state.members || []).find(function(x) { return x.member_id === tx.member_id; }) || { name: 'সমিতি অফিস', member_no: '-', phone: '' };
      var st = state.settings || {};
      var calc = FS.LedgerCalc ? FS.LedgerCalc.compute(state) : { memberSavings: {} };
      var curBal = m.member_id ? (calc.memberSavings[m.member_id] || 0) : 0;

      FS.UI.openModal('ডিজিটাল লেনদেন রসিদ (PNG)',
        '<div style="text-align:center;"><canvas id="rcpt-canvas" class="receipt-preview-canvas" width="540" height="710"></canvas></div>' +
        '<div class="grid-2" style="margin-top:12px;">' +
          '<button id="btn-rcpt-dl" class="btn btn-coral">' + FSIcons.svg('download', 15) + ' রসিদ সেভ / শেয়ার</button>' +
          '<button id="btn-rcpt-sms" class="btn btn-blue">ফ্রি SMS পাঠান</button>' +
        '</div>' +
        '<div class="grid-2" style="margin-top:8px;">' +
          '<button id="btn-rcpt-wa" class="btn btn-green">WhatsApp বার্তা</button>' +
          '<button id="btn-rcpt-chat" class="btn btn-gold">সমিতি চ্যাটে শেয়ার</button>' +
        '</div>',
        async function() {
          var c = document.getElementById('rcpt-canvas');
          var ctx = c.getContext('2d');

          // Soft Neo-Glass Receipt Background
          var grad = ctx.createLinearGradient(0, 0, 540, 710);
          grad.addColorStop(0, '#F8FBFE');
          grad.addColorStop(1, '#E6EDF5');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 540, 710);

          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 4;
          ctx.strokeRect(18, 18, 504, 674);

          // Top Coral Accent Bar
          var barGrad = ctx.createLinearGradient(18, 18, 522, 18);
          barGrad.addColorStop(0, '#FF8E53');
          barGrad.addColorStop(1, '#FA5238');
          ctx.fillStyle = barGrad;
          ctx.fillRect(18, 18, 504, 12);

          // Dynamic Somity Icon / Logo
          var logoImg = await loadImg(st.icon_data_url || './icon-192.png');
          if (logoImg) {
            ctx.drawImage(logoImg, 40, 44, 54, 54);
          }

          ctx.fillStyle = '#0F172A';
          ctx.font = 'bold 24px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(st.name || 'ফ্রেন্ডস সমবায় সমিতি', 282, 74);
          ctx.fillStyle = '#475569';
          ctx.font = '15px sans-serif';
          ctx.fillText('ডিজিটাল লেনদেন রসিদ • কোড: ' + (st.invite_code || '-'), 282, 100);

          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(40, 118); ctx.lineTo(500, 118); ctx.stroke();

          ctx.textAlign = 'left';
          ctx.font = '17px sans-serif';
          var rows = [
            ['রসিদ নং:', tx.tx_id],
            ['তারিখ:', FS.formatDateBn(tx.created_at)],
            ['সদস্যের নাম:', m.name + ' (#' + m.member_no + ')'],
            ['লেনদেনের ধরন:', (FS.TX_TYPE_LABELS[tx.type] || tx.type) + (String(tx.is_advance) === 'yes' ? ' (অগ্রিম)' : '')],
            ['মাধ্যম:', FS.WALLET_LABELS[tx.account_type] || tx.account_type],
            ['মাস / পিরিয়ড:', FS.toBn(tx.period || '-')],
            ['মোট সঞ্চয় স্থিতি:', m.member_id ? FS.taka(curBal) : '-'],
            ['নোট:', tx.note || '-']
          ];
          var y = 158;
          rows.forEach(function(r) {
            ctx.fillStyle = '#64748B'; ctx.fillText(r[0], 44, y);
            ctx.fillStyle = '#0F172A'; ctx.fillText(String(r[1]).slice(0, 30), 210, y);
            y += 35;
          });

          // Highlighted Amount Pill
          ctx.fillStyle = '#ECFDF5';
          ctx.fillRect(40, 446, 460, 64);
          ctx.strokeStyle = '#10B981';
          ctx.lineWidth = 2;
          ctx.strokeRect(40, 446, 460, 64);
          ctx.fillStyle = '#059669';
          ctx.font = 'bold 27px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('মোট টাকা: ' + FS.taka(tx.amount), 270, 484);

          // Amount in Bangla Words + Offline Verification QR Matrix
          var bnWords = FS.toBanglaWords ? FS.toBanglaWords(tx.amount) : '';
          ctx.fillStyle = '#334155';
          ctx.font = 'bold 13.5px sans-serif';
          ctx.fillText('কথায়: ' + bnWords.slice(0, 48), 270, 532);

          var vrfSeed = String(tx.tx_id || '') + '|' + String(tx.amount || 0) + '|' + String(tx.created_at || 0);
          var vrfCode = computeReceiptHash(vrfSeed);
          drawOfflineQrMatrix(ctx, vrfSeed, 226, 548, 86);
          ctx.fillStyle = '#64748B';
          ctx.font = '11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('যাচাই কোড: ' + vrfCode, 269, 648);

          // Dynamic Official Seal & Admin Signature
          var sealImg = await loadImg(st.seal_data_url);
          if (sealImg) {
            ctx.drawImage(sealImg, 48, 558, 76, 76);
          } else {
            ctx.strokeStyle = '#94A3B8';
            ctx.beginPath(); ctx.arc(86, 596, 33, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = '#64748B'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('অফিশিয়াল', 86, 593); ctx.fillText('সিল', 86, 608);
          }

          var sigImg = await loadImg(st.signature_data_url);
          if (sigImg) {
            ctx.drawImage(sigImg, 365, 562, 124, 46);
          }
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(348, 616); ctx.lineTo(498, 616); ctx.stroke();
          ctx.fillStyle = '#475569';
          ctx.font = '13px sans-serif';
          ctx.textAlign = 'right';
          var commList = Array.isArray(st.committee) ? st.committee : [];
          var cashr = commList.find(function(x) { return String(x.role_title || '').indexOf('কোষাধ্যক্ষ') !== -1; }) || commList[0];
          ctx.fillText(cashr ? (cashr.role_title + ': ' + cashr.name) : ('আদায়কারী: ' + (tx.collected_by || 'এডমিন')), 498, 636);

          var smsMsg = (st.name || 'সমিতি') + ' ডিজিটাল রসিদ: জনাব ' + m.name + ', আপনার ' + FS.taka(tx.amount) + ' (' + (FS.TX_TYPE_LABELS[tx.type] || tx.type) + ') জমা হয়েছে।' + (m.member_id ? ' বর্তমান স্থিতি: ' + FS.taka(curBal) + '।' : '') + ' রসিদ: ' + tx.tx_id;

          document.getElementById('btn-rcpt-dl').onclick = function() {
            var dataUrl = c.toDataURL('image/png');
            if (global.FriendsBridge && typeof global.FriendsBridge.shareReceiptPng === 'function') {
              global.FriendsBridge.shareReceiptPng(dataUrl, 'receipt_' + tx.tx_id + '.png');
            } else {
              var a = document.createElement('a');
              a.href = dataUrl; a.download = 'receipt_' + tx.tx_id + '.png'; a.click();
            }
            FS.UI.toast('PNG রসিদ প্রস্তুত ✓');
          };
          document.getElementById('btn-rcpt-sms').onclick = function() { FS.UI.sendFreeSms(m.phone, smsMsg); };
          document.getElementById('btn-rcpt-wa').onclick = function() { FS.UI.sendFreeWhatsApp(m.phone, smsMsg); };
          document.getElementById('btn-rcpt-chat').onclick = async function() {
            var shareTxt = '[রসিদ] ' + m.name + ' (#' + m.member_no + ') • ' + (FS.TX_TYPE_LABELS[tx.type] || tx.type) + ': ' + FS.taka(tx.amount) + ' (' + (FS.WALLET_LABELS[tx.account_type] || tx.account_type) + ') • নং: ' + tx.tx_id;
            await FS.Sync.enqueue(FS.App.activeSomityId, 'chat_send', { channel: 'general', text: shareTxt });
            FS.UI.closeModal();
            FS.UI.toast('রসিদটি সমিতির গ্রুপ চ্যাটে শেয়ার হয়েছে ✓');
            FS.App.switchTab('chat');
            FS.App.refreshActive(false);
          };
        }
      );
    },

    exportExcel: function(state) {
      var calc = FS.LedgerCalc.compute(state);
      var memMap = {};
      (state.members || []).forEach(function(m) { memMap[m.member_id] = m.name; });

      var ledgerRows = [['রসিদ নং', 'তারিখ', 'সদস্য', 'ধরন', 'টাকা', 'মাধ্যম', 'পিরিয়ড', 'অগ্রিম', 'আদায়কারী', 'নোট']];
      (state.ledger || []).forEach(function(t) {
        if (String(t.is_voided) === 'yes') return;
        ledgerRows.push([
          t.tx_id, FS.formatDateBn(t.created_at), memMap[t.member_id] || 'সমিতি অফিস',
          FS.TX_TYPE_LABELS[t.type] || t.type, Number(t.amount || 0),
          FS.WALLET_LABELS[t.account_type] || t.account_type, t.period || '',
          t.is_advance === 'yes' ? 'হ্যাঁ' : 'না', t.collected_by || '', t.note || ''
        ]);
      });

      var memberRows = [['সদস্য নং', 'নাম', 'মোবাইল', 'এলাকা', 'শেয়ার', 'রোল', 'স্ট্যাটাস', 'বর্তমান সঞ্চয়']];
      (state.members || []).forEach(function(m) {
        memberRows.push([
          m.member_no, m.name, m.phone, m.area || '', Number(m.shares || 1),
          FS.ROLE_LABELS[m.role] || m.role, m.status, Number(calc.memberSavings[m.member_id] || 0)
        ]);
      });

      var loanRows = [['ঋণ নং', 'সদস্য', 'আসল', 'মুনাফা %', 'কিস্তি সংখ্যা', 'পরিশোধিত', 'স্ট্যাটাস']];
      (state.loans || []).forEach(function(ln) {
        loanRows.push([ln.loan_id, memMap[ln.member_id] || ln.member_id, Number(ln.principal || 0), Number(ln.profit_rate || 0), Number(ln.emi_count || 0), Number(ln.paid_amount || 0), ln.status]);
      });

      var walletRows = [['ওয়ালেট মাধ্যম', 'বর্তমান ব্যালেন্স']];
      ['cash', 'bkash', 'nagad', 'bank'].forEach(function(k) {
        walletRows.push([FS.WALLET_LABELS[k], Number(calc.wallets[k] || 0)]);
      });
      walletRows.push(['মোট নগদ তহবিল', Number(calc.liquidTotal || 0)]);
      walletRows.push(['মোট তহবিল (বকেয়া ঋণসহ)', Number(calc.totalFund || 0)]);

      FSExcel.exportWorkbook('Somity_Report_' + FS.curPeriod() + '.xls', [
        { name: 'Ledger', rows: ledgerRows },
        { name: 'Members', rows: memberRows },
        { name: 'Loans', rows: loanRows },
        { name: 'Wallets', rows: walletRows }
      ]);
      FS.UI.toast('৪-শিট Excel রিপোর্ট ডাউনলোড হয়েছে ✓');
    },

    exportCsvRows: function(filename, rows) {
      var csv = '\uFEFF' + (rows || []).map(function(r) {
        return r.map(function(cell) {
          var s = String(cell === null || cell === undefined ? '' : cell).replace(/"/g, '""');
          return '"' + s + '"';
        }).join(',');
      }).join('\n');
      if (global.FriendsBridge && typeof global.FriendsBridge.saveTextFile === 'function') {
        global.FriendsBridge.saveTextFile(filename, csv, 'text/csv');
      } else {
        var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = filename; a.click();
      }
      FS.UI.toast('CSV রিপোর্ট ডাউনলোড হয়েছে ✓');
    },

    exportAuditCsv: function(state) {
      var rows = [['সময়', 'কাজ', 'অ্যাক্টর', 'টার্গেট', 'বিবরণ']];
      (state.audit || []).slice().reverse().forEach(function(a) {
        rows.push([FS.formatDateBn(a.created_at), a.action || '', a.actor_name || '', a.target_id || '', a.detail_json || '']);
      });
      FS.Reports.exportCsvRows('Audit_Log_' + FS.curPeriod() + '.csv', rows);
    },

    openReportCenterModal: function(state) {
      var activeMems = (state.members || []).filter(function(m) { return m.status === 'active'; });
      var curYr = String(new Date().getFullYear());
      var repKinds = [
        ['summary', '১. আর্থিক সারাংশ'],
        ['arrears', '২. চলতি মাস পর্যন্ত বকেয়া তালিকা'],
        ['members', '৩. সদস্য তালিকা ও জমা'],
        ['dividend', '৪. মূলধন ও লভ্যাংশ বণ্টন'],
        ['capital', '৫. মূলধন ও বিনিয়োগ রিপোর্ট'],
        ['deposits', '৬. সকল জমার তালিকা'],
        ['bank', '৭. ব্যাংক ও FDR রিপোর্ট'],
        ['loans', '৮. ঋণ ও হাওলাত (পাওনা/দেনা)'],
        ['cashflow', '৯. আয়-ব্যয় বিবরণী'],
        ['sales', '১০. সম্পদ বিক্রয় ও FDR ভাঙানো']
      ];

      function buildReportData(kind) {
        var c = FS.LedgerCalc.compute(state);
        var memMap = {};
        (state.members || []).forEach(function(m) { memMap[m.member_id] = m; });
        var title = (repKinds.find(function(x) { return x[0] === kind; }) || ['', 'রিপোর্ট'])[1];
        var rows = [];
        var waLines = ['*' + (state.settings.name || 'সমিতি') + ' — ' + title + '*'];

        if (kind === 'summary') {
          rows = [['বিবরণ', 'টাকা (৳)'], ['মোট তহবিল', c.totalFund], ['মোট নগদ (৪ ওয়ালেট)', c.liquidTotal], ['বিনিয়োগকৃত মূলধন', c.assetNetInvested], ['ঋণ পাওনা', c.totalLoansReceivable], ['ঋণ দেনা', c.totalLoansPayable], ['নিট বণ্টনযোগ্য লাভ', c.netProfit]];
          rows.slice(1).forEach(function(r) { waLines.push(r[0] + ': ' + FS.taka(r[1])); });
        } else if (kind === 'arrears') {
          rows = [['ক্রমিক', 'সদস্য', 'প্রদেয়', 'পরিশোধ', 'বকেয়া']];
          c.defaulters.forEach(function(d, i) {
            rows.push([i + 1, d.member.name, d.required, d.paid, d.due]);
            waLines.push(FS.toBn(i + 1) + '. ' + d.member.name + ' — বকেয়া ' + FS.taka(d.due));
          });
        } else if (kind === 'members') {
          rows = [['নং', 'নাম', 'মোবাইল', 'রোল', 'মূল জমা', 'লভ্যাংশ', 'মোট']];
          activeMems.forEach(function(m) {
            var pr = Math.round(c.memberPrincipal[m.member_id] || 0);
            var dv = Math.round(c.memberDividend[m.member_id] || 0);
            rows.push([FS.padMemberNo(m.member_no), m.name, m.phone, m.role, pr, dv, pr + dv]);
          });
          waLines.push('সক্রিয় সদস্য: ' + FS.toBn(activeMems.length) + ' জন • মোট মূল জমা: ' + FS.taka(c.totalSavings));
        } else if (kind === 'dividend') {
          rows = [['সদস্য', 'মূল জমা', 'শেয়ার', 'অর্জিত লভ্যাংশ', 'মোট']];
          activeMems.forEach(function(m) {
            var pr = Math.round(c.memberPrincipal[m.member_id] || 0);
            var dv = Math.round(c.memberDividend[m.member_id] || 0);
            rows.push([m.name, pr, m.shares || 1, dv, pr + dv]);
          });
          waLines.push('বণ্টনযোগ্য নিট লাভ: ' + FS.taka(c.netProfit));
        } else if (kind === 'capital') {
          rows = [['ধরন', 'শিরোনাম', 'খাত', 'মূলধন/পরিশোধ', 'প্রকৃত লাভ/ক্ষতি', 'স্ট্যাটাস']];
          (state.assets || []).forEach(function(a) {
            rows.push([a.kind, a.title, a.sector, a.paid_amount || a.principal, a.actual_profit || 0, a.status]);
          });
          waLines.push('মোট বিনিয়োগকৃত মূলধন: ' + FS.taka(c.assetNetInvested));
        } else if (kind === 'deposits') {
          rows = [['রসিদ', 'তারিখ', 'সদস্য', 'ধরন', 'টাকা', 'মাধ্যম', 'পিরিয়ড']];
          (state.ledger || []).forEach(function(t) {
            if (String(t.is_voided) === 'yes') return;
            if (['installment', 'deposit', 'onetime_capital'].indexOf(t.type) !== -1) {
              rows.push([t.tx_id, FS.formatDateBn(t.created_at), memMap[t.member_id] ? memMap[t.member_id].name : 'অফিস', FS.TX_TYPE_LABELS[t.type] || t.type, t.amount, t.account_type, t.period]);
            }
          });
          waLines.push('মোট জমা রেকর্ড: ' + FS.toBn(rows.length - 1) + 'টি');
        } else if (kind === 'bank') {
          var bMap = FS.BankInvest ? FS.BankInvest.computeBankBalances(state) : {};
          rows = [['ব্যাংক', 'শাখা', 'A/C', 'প্রারম্ভিক', 'বর্তমান ব্যালেন্স']];
          (state.bank_accounts || []).forEach(function(b) {
            rows.push([b.bank_name, b.branch || '', b.acct_last4 || '', b.opening_balance || 0, bMap[b.bank_id] || 0]);
            waLines.push(b.bank_name + ': ' + FS.taka(bMap[b.bank_id] || 0));
          });
        } else if (kind === 'loans') {
          rows = [['আইডি', 'দিক', 'নাম', 'আসল', 'হার %', 'পরিশোধ', 'স্ট্যাটাস']];
          (state.loans || []).forEach(function(ln) {
            var lm = {}; try { lm = JSON.parse(ln.meta_json || '{}'); } catch (e) {}
            rows.push([ln.loan_id, lm.direction === 'taken' ? 'দেনা' : 'পাওনা', memMap[ln.member_id] ? memMap[ln.member_id].name : (lm.party_name || '-'), ln.principal, ln.profit_rate, ln.paid_amount, ln.status]);
          });
          waLines.push('মোট পাওনা: ' + FS.taka(c.totalLoansReceivable) + ' • দেনা: ' + FS.taka(c.totalLoansPayable));
        } else if (kind === 'cashflow') {
          rows = [['তারিখ', 'ধরন', 'টাকা', 'মাধ্যম', 'নোট']];
          (state.ledger || []).forEach(function(t) {
            if (String(t.is_voided) === 'yes') return;
            if (['office_income', 'office_expense', 'fine', 'invest_profit', 'invest_loss'].indexOf(t.type) !== -1) {
              rows.push([FS.formatDateBn(t.created_at), FS.TX_TYPE_LABELS[t.type] || t.type, t.amount, t.account_type, t.note || '']);
            }
          });
          waLines.push('মোট আয়/লাভ: ' + FS.taka(c.totalOfficeIn + c.totalInvestProfit + c.totalFines) + ' • খরচ/ক্ষতি: ' + FS.taka(c.totalOfficeOut + c.totalInvestLoss));
        } else {
          rows = [['তারিখ', 'সম্পদ', 'মূলধন', 'প্রাপ্ত টাকা', 'লাভ/ক্ষতি']];
          (state.assets || []).forEach(function(a) {
            var m = {}; try { m = JSON.parse(a.meta_json || '{}'); } catch (e) {}
            (m.sales || []).forEach(function(s) {
              rows.push([s.date, a.title, s.sold_principal, s.proceeds, s.profit_loss]);
            });
          });
          waLines.push('সম্পদ বিক্রয়/ভাঙানো এন্ট্রি: ' + FS.toBn(rows.length - 1) + 'টি');
        }
        return { title: title, rows: rows, waText: waLines.join('\n') };
      }

      FS.UI.openModal('১০-ধরনের পূর্ণাঙ্গ রিপোর্ট কেন্দ্র',
        '<label class="field-lbl">রিপোর্ট নির্বাচন করুন</label>' +
        '<select id="rc-kind" class="neo-select">' +
          repKinds.map(function(k) { return '<option value="' + k[0] + '">' + k[1] + '</option>'; }).join('') +
        '</select>' +
        '<div id="rc-preview" class="tbl-wrap" style="max-height:210px;overflow:auto;margin-top:10px;"></div>' +
        '<div class="grid-2" style="margin-top:10px;">' +
          '<button id="btn-rc-csv" class="btn btn-sm btn-green">Excel (CSV)</button>' +
          '<button id="btn-rc-wa" class="btn btn-sm btn-blue">WhatsApp সারাংশ</button>' +
        '</div>' +
        '<div class="grid-2" style="margin-top:8px;">' +
          '<button id="btn-rc-xls" class="btn btn-sm btn-gold">৪-শিট Excel (.xls)</button>' +
          '<button id="btn-rc-aud" class="btn btn-sm">অডিট লগ CSV</button>' +
        '</div>' +
        '<hr style="border:none;border-top:1px solid rgba(148,163,184,0.25);margin:14px 0;" />' +
        '<div style="font-weight:700;margin-bottom:4px;">সদস্যভিত্তিক ১২-মাসের বার্ষিক স্টেটমেন্ট</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">সদস্য</label><select id="ms-mem" class="neo-select">' +
            activeMems.map(function(m) { return '<option value="' + FS.esc(m.member_id) + '">' + FS.esc(m.name) + ' (#' + FS.padMemberNo(m.member_no) + ')</option>'; }).join('') +
          '</select></div>' +
          '<div><label class="field-lbl">বছর</label><input id="ms-yr" type="number" class="neo-input" value="' + curYr + '" /></div>' +
        '</div>' +
        '<div class="grid-2" style="margin-top:10px;">' +
          '<button id="btn-ms-csv" class="btn btn-sm btn-coral">১২-মাস CSV ডাউনলোড</button>' +
          '<button id="btn-ms-wa" class="btn btn-sm btn-green">১২-মাস WhatsApp</button>' +
        '</div>',
        function() {
          function drawPrev() {
            var d = buildReportData(document.getElementById('rc-kind').value);
            var hdr = d.rows[0] || [];
            var body = d.rows.slice(1, 16);
            document.getElementById('rc-preview').innerHTML = '<table class="neo-table">' +
              '<thead><tr>' + hdr.map(function(h) { return '<th>' + FS.esc(h) + '</th>'; }).join('') + '</tr></thead>' +
              '<tbody>' + (body.length ? body.map(function(r) {
                return '<tr>' + r.map(function(c) { return '<td>' + FS.esc(c) + '</td>'; }).join('') + '</tr>';
              }).join('') : '<tr><td colspan="' + Math.max(1, hdr.length) + '" class="muted-center">কোনো ডেটা নেই</td></tr>') + '</tbody>' +
            '</table>';
          }
          document.getElementById('rc-kind').onchange = drawPrev;
          drawPrev();

          document.getElementById('btn-rc-csv').onclick = function() {
            var k = document.getElementById('rc-kind').value;
            var d = buildReportData(k);
            FS.Reports.exportCsvRows('Report_' + k + '_' + FS.curPeriod() + '.csv', d.rows);
          };
          document.getElementById('btn-rc-wa').onclick = function() {
            var d = buildReportData(document.getElementById('rc-kind').value);
            FS.UI.sendFreeWhatsApp('', d.waText);
          };
          document.getElementById('btn-rc-xls').onclick = function() { FS.Reports.exportExcel(state); };
          document.getElementById('btn-rc-aud').onclick = function() { FS.Reports.exportAuditCsv(state); };

          function buildAnnualMemberRows() {
            var mid = document.getElementById('ms-mem').value;
            var yr = String(document.getElementById('ms-yr').value || curYr).slice(0, 4);
            var mem = activeMems.find(function(x) { return x.member_id === mid; });
            var months = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
            var rows = [['মাস', 'পিরিয়ড', 'জমা টাকা (৳)']];
            var sum = 0;
            for (var i = 0; i < 12; i++) {
              var per = yr + '-' + String(i + 1).padStart(2, '0');
              var mAmt = (state.ledger || []).reduce(function(acc, t) {
                if (String(t.is_voided) === 'yes' || t.member_id !== mid) return acc;
                if (['installment', 'deposit', 'onetime_capital'].indexOf(t.type) !== -1 && FS.normalizePeriod(t.period) === per) {
                  return acc + Number(t.amount || 0);
                }
                return acc;
              }, 0);
              sum += mAmt;
              rows.push([months[i], per, mAmt]);
            }
            rows.push(['মোট (' + yr + ')', '', sum]);
            return { mem: mem, yr: yr, rows: rows, sum: sum };
          }

          document.getElementById('btn-ms-csv').onclick = function() {
            var d = buildAnnualMemberRows();
            if (!d.mem) return;
            FS.Reports.exportCsvRows('Member_' + FS.padMemberNo(d.mem.member_no) + '_' + d.yr + '.csv', d.rows);
          };
          document.getElementById('btn-ms-wa').onclick = function() {
            var d = buildAnnualMemberRows();
            if (!d.mem) return;
            var txt = '*' + (state.settings.name || 'সমিতি') + ' — বার্ষিক স্টেটমেন্ট (' + FS.toBn(d.yr) + ')*\nসদস্য: ' + d.mem.name + ' (#' + FS.padMemberNo(d.mem.member_no) + ')\n' +
              d.rows.slice(1, 13).map(function(r) { return r[0] + ': ' + FS.taka(r[2]); }).join(' | ') +
              '\nমোট বার্ষিক জমা: ' + FS.taka(d.sum);
            FS.UI.sendFreeWhatsApp(d.mem.phone, txt);
          };
        }
      );
    },

    printStatementPdf: function(state) {
      if (global.FriendsBridge && typeof global.FriendsBridge.printWebView === 'function') {
        global.FriendsBridge.printWebView((state.settings.name || 'Somity') + '_Statement_' + FS.curPeriod());
      } else {
        window.print();
      }
    },

    renderBackupPanel: async function(slot, state) {
      var session = FS.Auth.getSession();
      var uid = session && session.user ? session.user.user_id : '';
      var somityId = FS.App.activeSomityId;
      var isOwner = state.role === 'owner';
      var isAdmin = isOwner || state.role === 'admin';
      var pending = FS.Sync.getPendingCount(uid, somityId);
      var lastSyncStr = state.last_sync_ts ? FS.formatDateBn(state.last_sync_ts) : 'এখনো হয়নি';

      slot.innerHTML =
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:8px;">' +
            '<div><h3 style="margin:0;">অফলাইন সিঙ্ক ও কিউ স্ট্যাটাস</h3><div class="muted">সর্বশেষ সিঙ্ক: ' + lastSyncStr + '</div></div>' +
            '<span class="badge ' + (pending > 0 ? 'badge-coral' : 'badge-green') + '">' + (pending > 0 ? FS.toBn(pending) + ' পেন্ডিং' : 'সব সিঙ্কড ✓') + '</span>' +
          '</div>' +
          '<div class="grid-2">' +
            '<button id="btn-bk-flush" class="btn btn-blue">' + FSIcons.svg('sync', 15) + ' এখনই সিঙ্ক করুন</button>' +
            '<button id="btn-bk-bat" class="btn btn-sm">' + FSIcons.svg('bell', 15) + ' ব্যাটারি সুরক্ষা</button>' +
          '</div>' +
        '</div>' +
        '<div class="neo-card">' +
          '<h3 style="margin:0 0 6px;">৭-দিন রোটেটিং অটো ব্যাকআপ ও সেফ রিস্টোর</h3>' +
          '<div class="muted" style="margin-bottom:12px;">অ্যাপ বন্ধের সময় পেন্ডিং এন্ট্রি অটো-সিঙ্ক হয় এবং প্রতিদিন সর্বশেষ ৭ দিনের JSON স্ন্যাপশট Google Drive-এ সংরক্ষিত থাকে। রিস্টোরের আগে সবসময় একটি সেফটি কপি অটো তৈরি হয়।</div>' +
          '<div class="grid-2">' +
            (isAdmin ? '<button id="btn-bk-cloud" class="btn btn-coral">' + FSIcons.svg('upload', 15) + ' ক্লাউড ব্যাকআপ</button>' : '') +
            '<button id="btn-bk-json" class="btn btn-gold">' + FSIcons.svg('download', 15) + ' ফোনে JSON সেভ</button>' +
          '</div>' +
          '<button id="btn-bk-mydrive" class="btn btn-green" style="width:100%;margin-top:8px;">' + FSIcons.svg('upload', 15) + ' Save to My Google Drive (এনক্রিপ্টেড .fsbak)</button>' +
          '<div class="muted" style="margin-top:6px;">WhatsApp-এর মতো আপনার নিজের Google Drive-এ পাসওয়ার্ড-সুরক্ষিত ব্যাকআপ রাখুন (সেন্ট্রাল ড্রাইভে ০ বাইট খরচ)।</div>' +
          (isOwner
            ? '<label class="field-lbl" style="margin-top:14px;">ফোন/ড্রাইভ থেকে .fsbak বা .json রিস্টোর (Owner Only)</label>' +
              '<input id="inp-bk-restore" type="file" accept=".json,.fsbak,application/json,text/plain" class="neo-input" />'
            : '') +
        '</div>' +
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:8px;">' +
            '<h3 style="margin:0;">ডিভাইস অটো-ভল্ট (সর্বশেষ ৫টি লোকাল ব্যাকআপ)</h3>' +
            '<button id="btn-dev-snap-now" class="btn btn-sm">এখনই কপি</button>' +
          '</div>' +
          '<div id="dev-snap-slot"></div>' +
        '</div>' +
        (isAdmin ?
          '<div class="neo-card" style="border:1.5px solid rgba(59,130,246,0.28);">' +
            '<div class="row-between" style="margin-bottom:6px;">' +
              '<div><h3 style="margin:0;">স্ট্যান্ডঅ্যালোন Google Sheet ও Excel হ্যান্ডওভার</h3>' +
              '<div class="muted">৫টি বাংলা সারসংক্ষেপ + প্রতিটি সদস্যের আলাদা খতিয়ান পেজসহ সম্পূর্ণ স্বাধীন শিট</div></div>' +
              (isOwner ? '<button id="btn-sheet-rebuild" class="btn btn-sm btn-blue">শিট রি-বিল্ড</button>' : '') +
            '</div>' +
            '<div id="ho-status-slot" class="muted" style="margin-top:8px;">স্ট্যাটাস লোড হচ্ছে...</div>' +
          '</div>' : '') +
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:8px;">' +
            '<h3 style="margin:0;">সংরক্ষিত স্ন্যাপশট তালিকা</h3>' +
            '<span class="badge badge-blue">' + (FS.Api.isCloudMode() ? 'Google Drive' : 'লোকাল ভল্ট') + '</span>' +
          '</div>' +
          '<div id="bk-list-slot" class="muted">লোড হচ্ছে...</div>' +
        '</div>';

      document.getElementById('btn-bk-flush').onclick = async function() {
        FS.UI.toast('ডেল্টা সিঙ্ক চলছে...');
        await FS.App.refreshActive(true);
      };
      document.getElementById('btn-bk-bat').onclick = function() {
        if (global.FriendsBridge && typeof global.FriendsBridge.requestIgnoreBatteryOpt === 'function') {
          global.FriendsBridge.requestIgnoreBatteryOpt();
        } else {
          FS.UI.toast('Android APK-তে এটি Battery Unrestricted সেটিং খুলবে');
        }
      };

      if (document.getElementById('btn-bk-cloud')) {
        document.getElementById('btn-bk-cloud').onclick = async function() {
          var btn = document.getElementById('btn-bk-cloud');
          btn.disabled = true; btn.textContent = 'ব্যাকআপ হচ্ছে...';
          var r = await FS.Api.call('backup_create', { somity_id: somityId });
          btn.disabled = false;
          FS.UI.toast(r.ok ? 'ব্যাকআপ সেভ হয়েছে: ' + r.file_name : (r.error || 'ব্যাকআপ ব্যর্থ'));
          FS.Reports.renderBackupPanel(slot, state);
        };
      }

      document.getElementById('btn-bk-json').onclick = function() {
        var exportPayload = Object.assign({ somity_id: somityId, exported_at: Date.now(), version: FS.APP_VERSION }, state);
        var json = JSON.stringify(exportPayload, null, 2);
        var fname = 'friends_somity_' + somityId + '_' + FS.curPeriod() + '.json';
        if (global.FriendsBridge && typeof global.FriendsBridge.saveTextFile === 'function') {
          global.FriendsBridge.saveTextFile(fname, json, 'application/json');
        } else {
          var blob = new Blob([json], { type: 'application/json' });
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = fname;
          a.click();
          setTimeout(function() { URL.revokeObjectURL(a.href); }, 1500);
        }
        FS.UI.toast('JSON ব্যাকআপ সেভ হয়েছে ✓');
      };

      // Encrypted Personal Google Drive Backup (.fsbak)
      document.getElementById('btn-bk-mydrive').onclick = function() {
        FS.UI.openModal('Save to My Google Drive (.fsbak)',
          '<div class="neo-inset muted" style="margin-bottom:10px;">একটি গোপন ব্যাকআপ পাসওয়ার্ড দিন (কমপক্ষে ৪ অক্ষর)। ফাইলটি এনক্রিপ্ট হয়ে আপনার ফোনের শেয়ার মেনুতে খুলবে—সেখান থেকে <strong>Save to Drive</strong> বেছে নিলেই আপনার নিজের Gmail ড্রাইভে সেভ হয়ে যাবে।</div>' +
          '<label class="field-lbl">ব্যাকআপ পাসওয়ার্ড *</label>' +
          '<input id="fsbak-pass" type="password" class="neo-input" placeholder="কমপক্ষে ৪ অক্ষর" />' +
          '<button id="btn-fsbak-go" class="btn btn-green" style="width:100%;margin-top:14px;">এনক্রিপ্ট ও Save to Drive করুন</button>',
          function() {
            document.getElementById('btn-fsbak-go').onclick = async function() {
              var pw = document.getElementById('fsbak-pass').value.trim();
              if (pw.length < 4) return FS.UI.toast('কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন');
              var payload = Object.assign({ somity_id: somityId, exported_at: Date.now(), version: FS.APP_VERSION }, state);
              var encText = await encryptFsBak(JSON.stringify(payload), pw);
              var fname = 'FriendsSomity_' + somityId + '_' + FS.curPeriod() + '.fsbak';
              if (global.FriendsBridge && typeof global.FriendsBridge.saveTextFile === 'function') {
                global.FriendsBridge.saveTextFile(fname, encText, 'application/octet-stream');
              } else {
                var blob = new Blob([encText], { type: 'text/plain' });
                var a = document.createElement('a');
                a.href = URL.createObjectURL(blob); a.download = fname; a.click();
              }
              FS.UI.closeModal();
              FS.UI.toast('এনক্রিপ্টেড .fsbak প্রস্তুত — শেয়ার থেকে Save to Drive দিন ✓');
            };
          }
        );
      };

      // Device 5-Snapshot Auto Vault UI
      function drawDevSnaps() {
        var box = document.getElementById('dev-snap-slot');
        if (!box) return;
        var snaps = FS.Sync.getLocalSnapshots(uid, somityId);
        if (!snaps.length) {
          box.innerHTML = '<div class="muted-center">এখনো কোনো লোকাল ডিভাইস স্ন্যাপশট নেই।</div>';
          return;
        }
        box.innerHTML = snaps.map(function(sn) {
          var kb = Math.max(1, Math.round((sn.size || 0) / 1024));
          return '<div class="neo-inset row-between" style="margin-bottom:6px;font-size:12px;">' +
            '<div><strong>' + FS.esc(sn.label) + '</strong><div class="muted">' + FS.formatDateBn(sn.created_at) + ' • ' + FS.toBn(kb) + ' KB</div></div>' +
            (isOwner ? '<button class="btn btn-sm btn-blue" data-dev-rst="' + FS.esc(sn.snap_id) + '">রিস্টোর</button>' : '') +
          '</div>';
        }).join('');
        box.querySelectorAll('[data-dev-rst]').forEach(function(b) {
          b.onclick = async function() {
            var target = snaps.find(function(x) { return x.snap_id === b.getAttribute('data-dev-rst'); });
            if (!target || !target.state) return;
            var res = await FS.Api.call('backup_restore', { somity_id: somityId, snapshot_json: target.state });
            FS.UI.toast(res.ok ? res.message : (res.error || 'রিস্টোর ব্যর্থ'));
            if (res.ok) FS.App.refreshActive(true);
          };
        });
      }
      drawDevSnaps();
      document.getElementById('btn-dev-snap-now').onclick = function() {
        FS.Sync.saveLocalSnapshot(uid, somityId, state, 'ম্যানুয়াল ডিভাইস স্ন্যাপশট');
        FS.UI.toast('ডিভাইস ভল্টে ব্যাকআপ সেভ হয়েছে ✓');
        drawDevSnaps();
      };

      var inp = document.getElementById('inp-bk-restore');
      if (inp) {
        inp.onchange = function(e) {
          var f = e.target.files && e.target.files[0];
          if (!f) return;
          var rd = new FileReader();
          rd.onload = async function(ev) {
            try {
              var parsed = JSON.parse(ev.target.result);
              if (parsed && parsed.format === 'FSBAK_V1') {
                FS.UI.openModal('এনক্রিপ্টেড .fsbak আনলক করুন',
                  '<label class="field-lbl">ব্যাকআপ পাসওয়ার্ড দিন</label>' +
                  '<input id="fsbak-dec-pw" type="password" class="neo-input" placeholder="পাসওয়ার্ড" />' +
                  '<button id="btn-fsbak-dec" class="btn btn-coral" style="width:100%;margin-top:12px;">আনলক ও রিস্টোর করুন</button>',
                  function() {
                    document.getElementById('btn-fsbak-dec').onclick = async function() {
                      try {
                        var plain = await decryptFsBak(parsed, document.getElementById('fsbak-dec-pw').value.trim());
                        var obj = JSON.parse(plain);
                        var res = await FS.Api.call('backup_restore', { somity_id: somityId, snapshot_json: obj });
                        FS.UI.toast(res.ok ? res.message : (res.error || 'রিস্টোর ব্যর্থ'));
                        if (res.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
                      } catch (err2) {
                        FS.UI.toast('ভুল ব্যাকআপ পাসওয়ার্ড বা ক্ষতিগ্রস্ত ফাইল');
                      }
                    };
                  }
                );
                return;
              }
              var res = await FS.Api.call('backup_restore', { somity_id: somityId, snapshot_json: parsed });
              FS.UI.toast(res.ok ? res.message : (res.error || 'রিস্টোর ব্যর্থ'));
              if (res.ok) FS.App.refreshActive(true);
            } catch (err) {
              FS.UI.toast('ভুল ব্যাকআপ ফাইল');
            }
          };
          rd.readAsText(f);
        };
      }

      if (isAdmin) {
        if (document.getElementById('btn-sheet-rebuild')) {
          document.getElementById('btn-sheet-rebuild').onclick = async function() {
            var rbBtn = document.getElementById('btn-sheet-rebuild');
            rbBtn.disabled = true; rbBtn.textContent = 'আপডেট হচ্ছে...';
            var r = await FS.Api.call('sheet_rebuild', { somity_id: somityId });
            rbBtn.disabled = false; rbBtn.textContent = 'শিট রি-বিল্ড';
            FS.UI.toast(r.ok ? r.message : (r.error || 'রি-বিল্ড ব্যর্থ'));
          };
        }
        renderHandoverStatusBox(document.getElementById('ho-status-slot'), state, somityId, isOwner);
      }

      var listSlot = document.getElementById('bk-list-slot');
      if (!isAdmin) {
        listSlot.innerHTML = '<div class="muted-center">ক্লাউড স্ন্যাপশট তালিকা শুধু প্রতিষ্ঠাতা ও এডমিন দেখতে পারবেন।</div>';
        return;
      }
      var lr = await FS.Api.call('backup_list', { somity_id: somityId });
      if (!lr.ok || !(lr.backups || []).length) {
        listSlot.innerHTML = '<div class="muted-center">এখনো কোনো স্ন্যাপশট নেই। উপরে "ক্লাউড ব্যাকআপ" বাটনে ট্যাপ করে প্রথম ব্যাকআপ নিন।</div>';
        return;
      }
      listSlot.innerHTML = lr.backups.map(function(b) {
        var kb = b.size ? Math.max(1, Math.round(Number(b.size) / 1024)) + ' KB' : '';
        return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
          '<div><strong style="font-size:12.5px;">' + FS.esc(b.name) + '</strong>' +
          '<div class="muted">' + FS.formatDateBn(b.created_at) + (kb ? ' • ' + kb : '') + '</div></div>' +
          (isOwner ? '<button class="btn btn-sm btn-blue" data-rst-id="' + FS.esc(b.file_id) + '">রিস্টোর</button>' : '') +
        '</div>';
      }).join('');

      listSlot.querySelectorAll('[data-rst-id]').forEach(function(btn) {
        btn.onclick = function() {
          var fid = btn.getAttribute('data-rst-id');
          FS.UI.openModal('নিরাপদ রিস্টোর নিশ্চিত করুন',
            '<div class="neo-inset" style="margin-bottom:12px;">রিস্টোর শুরু করার আগে সিস্টেম স্বয়ংক্রিয়ভাবে বর্তমান ডেটার একটি <strong>pre_restore_safety</strong> ব্যাকআপ রেখে নেবে। আপনি কি এগোতে চান?</div>' +
            '<div class="grid-2">' +
              '<button id="rst-no" class="btn">বাতিল</button>' +
              '<button id="rst-yes" class="btn btn-coral">হ্যাঁ, রিস্টোর করুন</button>' +
            '</div>',
            function() {
              document.getElementById('rst-no').onclick = FS.UI.closeModal;
              document.getElementById('rst-yes').onclick = async function() {
                FS.UI.closeModal();
                var res = await FS.Api.call('backup_restore', { somity_id: somityId, file_id: fid });
                FS.UI.toast(res.ok ? res.message : (res.error || 'রিস্টোর ব্যর্থ'));
                if (res.ok) FS.App.refreshActive(true);
              };
            }
          );
        };
      });
    }
  };
  async function renderHandoverStatusBox(box, state, somityId, isOwner) {
    if (!box) return;
    var res = await FS.Api.call('sheet_handover_status', { somity_id: somityId });
    if (!res.ok) {
      box.innerHTML = '<div class="muted">' + FS.esc(res.error || 'স্ট্যাটাস লোড ব্যর্থ') + '</div>';
      return;
    }
    var ho = res.handover;

    if (ho && ho.status === 'pending') {
      box.innerHTML =
        '<div class="neo-inset" style="border-left:4px solid #F59E0B;">' +
          '<div class="row-between">' +
            '<strong style="color:#B45309;">অ্যাপ অ্যাডমিনের অনুমোদনের অপেক্ষায় (Pending)</strong>' +
            '<span class="badge">পেন্ডিং</span>' +
          '</div>' +
          '<div class="muted" style="margin-top:4px;">আবেদনের তারিখ: ' + FS.formatDateBn(ho.created_at) + ' • নমিনি/KYC: ' + (ho.include_kyc ? 'সহ' : 'ছাড়া') + '</div>' +
          '<div class="muted" style="margin-top:4px;">অ্যাপ অ্যাডমিন (Super Admin) অনুমোদন দিলেই এখানে Google Sheet ও Excel ডাউনলোড বাটন চালু হবে।</div>' +
          '<button id="btn-ho-refresh" class="btn btn-sm" style="margin-top:8px;">স্ট্যাটাস রিফ্রেশ করুন</button>' +
        '</div>';
      document.getElementById('btn-ho-refresh').onclick = function() {
        renderHandoverStatusBox(box, state, somityId, isOwner);
      };
      return;
    }

    if (ho && ho.status === 'approved' && ho.copy_url) {
      box.innerHTML =
        '<div class="neo-inset" style="border-left:4px solid #10B981;">' +
          '<div class="row-between">' +
            '<strong style="color:#059669;">স্ট্যান্ডঅ্যালোন শিট অনুমোদিত ও প্রস্তুত ✓</strong>' +
            '<span class="badge badge-green">অনুমোদিত</span>' +
          '</div>' +
          '<div class="muted" style="margin-top:4px;">অনুমোদনের তারিখ: ' + FS.formatDateBn(ho.updated_at) + (ho.admin_note ? ' • নোট: ' + FS.esc(ho.admin_note) : '') + '</div>' +
          '<div class="grid-2" style="margin-top:10px;">' +
            '<button id="btn-ho-copy" class="btn btn-green">' + FSIcons.svg('book', 14) + ' Google Sheet কপি</button>' +
            '<button id="btn-ho-xlsx" class="btn btn-coral">' + FSIcons.svg('download', 14) + ' Excel (.xlsx) ডাউনলোড</button>' +
          '</div>' +
          (isOwner ? '<button id="btn-ho-reapply" class="btn btn-sm" style="width:100%;margin-top:8px;">নতুন আপডেটেড কপির জন্য আবার আবেদন করুন</button>' : '') +
        '</div>';

      document.getElementById('btn-ho-copy').onclick = function() {
        if (ho.copy_url.indexOf('local://') === 0) {
          FS.Reports.exportExcel(state);
          return;
        }
        if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(ho.copy_url);
        else window.open(ho.copy_url, '_blank');
      };
      document.getElementById('btn-ho-xlsx').onclick = function() {
        if (ho.xlsx_url.indexOf('local://') === 0) {
          FS.Reports.exportExcel(state);
          return;
        }
        if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(ho.xlsx_url);
        else window.open(ho.xlsx_url, '_blank');
      };
      if (document.getElementById('btn-ho-reapply')) {
        document.getElementById('btn-ho-reapply').onclick = function() { openHandoverRequestModal(box, state, somityId, isOwner); };
      }
      return;
    }

    var prevBanner = '';
    if (ho && (ho.status === 'rejected' || ho.status === 'revoked')) {
      prevBanner = '<div class="neo-inset" style="margin-bottom:8px;border-left:4px solid var(--accent);">' +
        '<strong>আগের আবেদন ' + (ho.status === 'revoked' ? 'প্রত্যাহার করা হয়েছে' : 'বাতিল হয়েছে') + '</strong>' +
        (ho.admin_note ? '<div class="muted">কারণ: ' + FS.esc(ho.admin_note) + '</div>' : '') +
      '</div>';
    }

    box.innerHTML = prevBanner +
      '<div class="neo-inset">' +
        '<div class="muted" style="margin-bottom:10px;">অ্যাপ ছাড়াই আলাদা Google Sheet বা Excel থেকে সমিতি চালাতে চাইলে হ্যান্ডওভার কপির আবেদন করুন। অ্যাপ অ্যাডমিন অনুমোদন দিলেই ডাউনলোড চালু হবে।</div>' +
        (isOwner
          ? '<button id="btn-ho-req" class="btn btn-gold" style="width:100%;">' + FSIcons.svg('upload', 15) + ' স্ট্যান্ডঅ্যালোন শিটের আবেদন করুন</button>'
          : '<div class="muted">শুধু সমিতির প্রতিষ্ঠাতা (Owner) হ্যান্ডওভার আবেদন করতে পারবেন।</div>') +
      '</div>';

    if (document.getElementById('btn-ho-req')) {
      document.getElementById('btn-ho-req').onclick = function() { openHandoverRequestModal(box, state, somityId, isOwner); };
    }
  }

  function openHandoverRequestModal(box, state, somityId, isOwner) {
    FS.UI.openModal('স্ট্যান্ডঅ্যালোন শিট হ্যান্ডওভার আবেদন',
      '<div class="neo-inset muted" style="margin-bottom:10px;">এই শিটে <strong>এক নজরে</strong>, <strong>মাসিক কিস্তি ও বকেয়া</strong>, <strong>বিনিয়োগ ও লভ্যাংশ</strong>, <strong>স্টেটমেন্ট কার্ড</strong> এবং প্রতিটি সদস্যের আলাদা খতিয়ান পেজ লাইভ ফর্মুলাসহ থাকবে (সব টেকনিক্যাল অ্যাপ-ট্যাব বাদ দেওয়া হবে)।</div>' +
      '<label class="row-gap" style="margin:10px 0;cursor:pointer;">' +
        '<input type="checkbox" id="ho-inc-kyc" checked />' +
        '<span>সদস্য প্রোফাইল ও নমিনি শিটসহ (KYC) চাই</span>' +
      '</label>' +
      '<label class="field-lbl">আবেদনের কারণ / নোট (ঐচ্ছিক)</label>' +
      '<input id="ho-req-note" class="neo-input" placeholder="যেমন: বার্ষিক অডিট ও অফলাইন Excel ব্যবহারের জন্য" />' +
      '<button id="btn-ho-submit" class="btn btn-coral" style="width:100%;margin-top:14px;">আবেদন পাঠান</button>',
      function() {
        document.getElementById('btn-ho-submit').onclick = async function() {
          var btn = document.getElementById('btn-ho-submit');
          btn.disabled = true; btn.textContent = 'পাঠানো হচ্ছে...';
          var r = await FS.Api.call('sheet_handover_request', {
            somity_id: somityId,
            include_kyc: document.getElementById('ho-inc-kyc').checked,
            note: document.getElementById('ho-req-note').value.trim()
          });
          btn.disabled = false;
          FS.UI.toast(r.ok ? r.message : (r.error || 'আবেদন ব্যর্থ'));
          if (r.ok) {
            FS.UI.closeModal();
            renderHandoverStatusBox(box, state, somityId, isOwner);
          }
        };
      }
    );
  }
  async function encryptFsBak(plainStr, password) {
    if (global.crypto && crypto.subtle) {
      var enc = new TextEncoder();
      var salt = crypto.getRandomValues(new Uint8Array(16));
      var iv = crypto.getRandomValues(new Uint8Array(12));
      var baseKey = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
      var key = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: salt, iterations: 60000, hash: 'SHA-256' },
        baseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt']
      );
      var ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(plainStr)));
      return JSON.stringify({
        format: 'FSBAK_V1', alg: 'AES-GCM',
        salt: btoa(String.fromCharCode.apply(null, salt)),
        iv: btoa(String.fromCharCode.apply(null, iv)),
        data: btoa(Array.from(ct).map(function(b) { return String.fromCharCode(b); }).join(''))
      });
    }
    return JSON.stringify({ format: 'FSBAK_V1', alg: 'B64', data: btoa(unescape(encodeURIComponent(plainStr))) });
  }

  async function decryptFsBak(envelope, password) {
    if (envelope.alg === 'B64') {
      return decodeURIComponent(escape(atob(envelope.data)));
    }
    var enc = new TextEncoder();
    var salt = Uint8Array.from(atob(envelope.salt), function(c) { return c.charCodeAt(0); });
    var iv = Uint8Array.from(atob(envelope.iv), function(c) { return c.charCodeAt(0); });
    var data = Uint8Array.from(atob(envelope.data), function(c) { return c.charCodeAt(0); });
    var baseKey = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    var key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: 60000, hash: 'SHA-256' },
      baseKey, { name: 'AES-GCM', length: 256 }, false, ['decrypt']
    );
    var pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, data);
    return new TextDecoder().decode(pt);
  }
  function computeReceiptHash(seedStr) {
    var h = 2166136261;
    for (var i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'VRF-' + ((h >>> 0).toString(36).toUpperCase().padStart(7, '0'));
  }

  function drawOfflineQrMatrix(ctx, seedStr, x, y, size) {
    var grid = 21;
    var cell = size / grid;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x - 4, y - 4, size + 8, size + 8);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 4, y - 4, size + 8, size + 8);

    function drawFinder(fx, fy) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(x + fx * cell, y + fy * cell, 7 * cell, 7 * cell);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x + (fx + 1) * cell, y + (fy + 1) * cell, 5 * cell, 5 * cell);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(x + (fx + 2) * cell, y + (fy + 2) * cell, 3 * cell, 3 * cell);
    }
    drawFinder(0, 0);
    drawFinder(grid - 7, 0);
    drawFinder(0, grid - 7);

    // Deterministic bit stream from seed
    var stateH = 0x811c9dc5;
    for (var k = 0; k < seedStr.length; k++) {
      stateH ^= seedStr.charCodeAt(k);
      stateH = Math.imul(stateH, 16777619);
    }
    ctx.fillStyle = '#0F172A';
    for (var r = 0; r < grid; r++) {
      for (var c = 0; c < grid; c++) {
        var inFinder = (r < 8 && c < 8) || (r < 8 && c >= grid - 8) || (r >= grid - 8 && c < 8);
        if (inFinder) continue;
        stateH ^= (r * 31 + c * 17);
        stateH = Math.imul(stateH, 16777619) >>> 0;
        if ((stateH & 1) === 1) {
          ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
  }
})(window);


/* === MODULE: modules/pro-tools/index.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  FS.ProTools = {
    /* ==================== 1. 5-POINT AUTO DATA VALIDATION CHECKLIST ==================== */
    runValidationChecks: function(state) {
      var members = state.members || [];
      var ledger = state.ledger || [];
      var calc = FS.LedgerCalc ? FS.LedgerCalc.compute(state) : { doubleEntryOk: true, doubleEntryDiff: 0 };

      var idSeen = {}, dupIds = 0;
      members.forEach(function(m) {
        if (idSeen[m.member_id]) dupIds++;
        idSeen[m.member_id] = true;
      });
      var badMemberRefs = ledger.filter(function(t) { return String(t.is_voided) !== 'yes' && t.member_id && !idSeen[t.member_id]; }).length;
      var nonPosAmts = ledger.filter(function(t) { return String(t.is_voided) !== 'yes' && Number(t.amount || 0) <= 0; }).length;
      var negShares = members.filter(function(m) { return Number(m.shares || 0) < 0; }).length;

      return [
        { label: '১. সকল সদস্য আইডি ইউনিক', ok: dupIds === 0, detail: dupIds === 0 ? 'ঠিক আছে ✓' : (FS.toBn(dupIds) + 'টি ডুপ্লিকেট') },
        { label: '২. লেজারের সকল সদস্য আইডি বৈধ', ok: badMemberRefs === 0, detail: badMemberRefs === 0 ? 'ঠিক আছে ✓' : (FS.toBn(badMemberRefs) + 'টি অজানা আইডি') },
        { label: '৩. সকল লেনদেনের অঙ্ক শূন্যের বেশি', ok: nonPosAmts === 0, detail: nonPosAmts === 0 ? 'ঠিক আছে ✓' : (FS.toBn(nonPosAmts) + 'টি অবৈধ অঙ্ক') },
        { label: '৪. কোনো সদস্যের শেয়ার ঋণাত্মক নয়', ok: negShares === 0, detail: negShares === 0 ? 'ঠিক আছে ✓' : (FS.toBn(negShares) + 'টি ঋণাত্মক শেয়ার') },
        { label: '৫. ডাবল-এন্ট্রি ব্যালেন্স রিকনসিলিয়েশন', ok: !!calc.doubleEntryOk, detail: calc.doubleEntryOk ? '১০০% মিল ✓' : ('অমিল: ' + FS.taka(calc.doubleEntryDiff)) }
      ];
    },

    /* ==================== 2. UNIVERSAL SAFE ENTRY EDITOR (WITH NEGATIVE CASH GUARD) ==================== */
    openUniversalEditorModal: function(state) {
      var isAdmin = ['owner', 'admin'].indexOf(state.role) !== -1;
      if (!isAdmin) return FS.UI.toast('শুধু Owner/Admin এন্ট্রি সংশোধন করতে পারবেন');

      var memMap = {};
      (state.members || []).forEach(function(m) { memMap[m.member_id] = m.name; });
      var q = '';

      FS.UI.openModal('ইউনিভার্সাল এন্ট্রি সংশোধন (নেগেটিভ গার্ডসহ)',
        '<div class="neo-inset muted" style="margin-bottom:8px;">যেকোনো লেজার এন্ট্রি নিরাপদে সংশোধন বা বাতিল করুন। কোনো ওয়ালেট ব্যালেন্স ঋণাত্মক (Negative) হয়ে গেলে সিস্টেম নিজে থেকেই পরিবর্তন ব্লক করবে।</div>' +
        '<input id="ue-q" class="neo-input" placeholder="রসিদ নং, নাম বা নোট দিয়ে খুঁজুন..." style="margin-bottom:10px;" />' +
        '<div id="ue-list" style="max-height:54vh;overflow-y:auto;"></div>',
        function() {
          function draw() {
            var ql = q.toLowerCase();
            var list = (state.ledger || []).slice().sort(function(a, b) { return Number(b.created_at) - Number(a.created_at); }).filter(function(t) {
              if (!ql) return true;
              return String(t.tx_id).toLowerCase().indexOf(ql) !== -1 ||
                     String(memMap[t.member_id] || '').toLowerCase().indexOf(ql) !== -1 ||
                     String(t.note || '').toLowerCase().indexOf(ql) !== -1;
            }).slice(0, 40);

            var box = document.getElementById('ue-list');
            box.innerHTML = list.map(function(t) {
              var isVoid = String(t.is_voided) === 'yes';
              var ageMin = Math.floor((Date.now() - Number(t.created_at || 0)) / 60000);
              var quickUndoLeft = Math.max(0, 15 - ageMin);
              return '<div class="neo-inset" style="margin-bottom:8px;' + (isVoid ? 'opacity:0.55;' : '') + '">' +
                '<div class="row-between">' +
                  '<div><strong>' + FS.esc(memMap[t.member_id] || 'সমিতি অফিস') + '</strong> • ' + FS.taka(t.amount) +
                  '<div class="muted">' + FS.esc(t.tx_id) + ' • ' + FS.esc(FS.TX_TYPE_LABELS[t.type] || t.type) + ' • ' + FS.toBn(t.period || '-') + '</div></div>' +
                  '<div class="row-gap" style="gap:5px;">' +
                    (!isVoid && quickUndoLeft > 0 ? '<span class="badge badge-coral">' + FS.toBn(quickUndoLeft) + 'মি.</span>' : '') +
                    '<button class="btn btn-sm btn-blue" data-ue-edit="' + FS.esc(t.tx_id) + '">সংশোধন</button>' +
                  '</div>' +
                '</div>' +
              '</div>';
            }).join('') || '<div class="muted-center">কোনো এন্ট্রি পাওয়া যায়নি।</div>';

            box.querySelectorAll('[data-ue-edit]').forEach(function(b) {
              b.onclick = function() {
                var tx = (state.ledger || []).find(function(x) { return x.tx_id === b.getAttribute('data-ue-edit'); });
                if (tx) openSingleEntryEditModal(tx, memMap[tx.member_id] || 'সমিতি অফিস');
              };
            });
          }
          draw();
          document.getElementById('ue-q').oninput = function(e) { q = e.target.value; draw(); };
        }
      );
    },

    /* ==================== 3. VALIDATION, FRAUD SCANNER & BLACKBOX ERROR LOGGER ==================== */
    openSecurityAuditToolsModal: function(state) {
      var checks = FS.ProTools.runValidationChecks(state);
      var errs = FS.ErrorLog ? FS.ErrorLog.list() : [];

      FS.UI.openModal('৫-পয়েন্ট ভ্যালিডেশন, ফ্রড স্ক্যান ও এরর লগার',
        '<div style="font-weight:700;margin-bottom:6px;">৫-পয়েন্ট অটো হিসাব যাচাই</div>' +
        '<div class="neo-inset" style="margin-bottom:12px;">' +
          checks.map(function(c) {
            return '<div class="perm-row"><span>' + FS.esc(c.label) + '</span>' +
              '<span class="badge ' + (c.ok ? 'badge-green' : 'badge-coral') + '">' + FS.esc(c.detail) + '</span></div>';
          }).join('') +
        '</div>' +
        '<div class="row-between" style="margin-bottom:6px;">' +
          '<strong>ফ্রড ও অসঙ্গতি স্ক্যানার</strong>' +
          '<button id="btn-run-fraud" class="btn btn-sm btn-coral">এখনই স্ক্যান করুন</button>' +
        '</div>' +
        '<div id="fraud-res-box" class="neo-inset muted" style="margin-bottom:12px;">উপরের বাটনে চাপলে ডুপ্লিকেট TrxID, অতিরিক্ত Void ও অস্বাভাবিক বড় লেনদেন যাচাই হবে।</div>' +
        '<div class="row-between" style="margin-bottom:6px;">' +
          '<strong>ব্ল্যাকবক্স এরর লগার (' + FS.toBn(errs.length) + ')</strong>' +
          '<button id="btn-clr-errs" class="btn btn-sm">ক্লিয়ার</button>' +
        '</div>' +
        '<div id="err-log-box" style="max-height:160px;overflow-y:auto;">' +
          (errs.length === 0
            ? '<div class="neo-inset muted-center">কোনো অ্যাপ ক্র্যাশ বা এরর নেই ✓</div>'
            : errs.slice(0, 15).map(function(er) {
                return '<div class="neo-inset" style="margin-bottom:5px;font-size:11.5px;"><strong>' + FS.esc(er.source) + '</strong> <span class="muted">(' + FS.formatDateBn(er.ts) + ')</span><div>' + FS.esc(er.message) + '</div></div>';
              }).join('')
          ) +
        '</div>',
        function() {
          document.getElementById('btn-run-fraud').onclick = async function() {
            var box = document.getElementById('fraud-res-box');
            box.textContent = 'স্ক্যান চলছে...';
            var r = await FS.Api.call('fraud_scan', { somity_id: FS.App.activeSomityId });
            if (!r.ok) { box.textContent = r.error || 'স্ক্যান ব্যর্থ'; return; }
            if (r.clean) {
              box.innerHTML = '<span class="badge badge-green">সবকিছু নিরাপদ ✓ (' + FS.toBn(r.scanned_tx) + ' লেনদেন ও ' + FS.toBn(r.scanned_payreqs) + ' রিকোয়েস্ট যাচাইকৃত)</span>';
            } else {
              box.innerHTML = r.alerts.map(function(a) {
                return '<div style="padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.2);"><strong style="color:var(--accent);">⚠ ' + FS.esc(a.title) + '</strong><div class="muted">' + FS.esc(a.detail) + '</div></div>';
              }).join('');
            }
          };
          document.getElementById('btn-clr-errs').onclick = function() {
            if (FS.ErrorLog) FS.ErrorLog.clear();
            document.getElementById('err-log-box').innerHTML = '<div class="neo-inset muted-center">এরর লগ পরিষ্কার করা হয়েছে ✓</div>';
            FS.UI.toast('এরর লগ ক্লিয়ার হয়েছে');
          };
        }
      );
    },

    /* ==================== 4. GLASS WIDGET CUSTOMIZER & READ-ONLY WEB PORTAL ==================== */
    openWidgetAndPortalModal: function(state) {
      var curHex = localStorage.getItem('fs_v1::global::widget_bg') || '#EAEFF5';
      var curOp = Number(localStorage.getItem('fs_v1::global::widget_op') || 92);
      var apiUrl = FS.getApiUrl();
      var portalUrl = apiUrl ? (apiUrl + (apiUrl.indexOf('?') === -1 ? '?' : '&') + 'a=portal') : '';

      var presets = [
        ['#EAEFF5', 'নিউ-গ্লাস লাইট'],
        ['#0F172A', 'ডার্ক গ্লাস'],
        ['#0F5132', 'এমারেল্ড গ্রিন'],
        ['#1E3A8A', 'রয়্যাল ব্লু'],
        ['#4C1D95', 'ডিপ ভায়োলেট']
      ];

      FS.UI.openModal('গ্লাস উইজেট কাস্টমাইজার ও ওয়েব পোর্টাল',
        '<div style="font-weight:700;margin-bottom:6px;">হোম-স্ক্রিন গ্লাস উইজেট রঙ ও স্বচ্ছতা</div>' +
        '<div class="row-gap" style="margin-bottom:10px;">' +
          presets.map(function(p) {
            return '<button type="button" class="color-swatch ' + (curHex === p[0] ? 'active' : '') + '" style="background:' + p[0] + ';" data-whex="' + p[0] + '" title="' + p[1] + '"></button>';
          }).join('') +
        '</div>' +
        '<label class="field-lbl">স্বচ্ছতা (Opacity): <strong id="w-op-lbl">' + FS.toBn(curOp) + '%</strong></label>' +
        '<input id="w-op-range" type="range" min="25" max="100" value="' + curOp + '" style="width:100%;" />' +
        '<button id="btn-w-apply" class="btn btn-coral" style="width:100%;margin-top:10px;">উইজেটে অ্যাপ্লাই করুন</button>' +
        '<hr style="border:none;border-top:1px solid rgba(148,163,184,0.25);margin:14px 0;" />' +
        '<div style="font-weight:700;margin-bottom:4px;">রিড-অনলি মেম্বার ওয়েব পোর্টাল</div>' +
        '<div class="muted" style="margin-bottom:8px;">যাঁদের ফোনে Android APK ইনস্টল করা সম্ভব নয় (যেমন iPhone বা কম্পিউটার), তাঁরা এই লিংক দিয়ে নিরাপদে নিজেদের হিসাব ও পাসবই দেখতে পারবেন।</div>' +
        (portalUrl
          ? '<div class="neo-inset" style="font-size:11.5px;word-break:break-all;margin-bottom:8px;">' + FS.esc(portalUrl) + '</div>' +
            '<div class="grid-2">' +
              '<button id="btn-pt-copy" class="btn btn-sm btn-gold">পোর্টাল লিংক কপি</button>' +
              '<button id="btn-pt-open" class="btn btn-sm btn-blue">ব্রাউজারে খুলুন</button>' +
            '</div>'
          : '<div class="neo-inset muted">ক্লাউড সার্ভার যুক্ত থাকলে ওয়েব পোর্টাল লিংক অটো তৈরি হবে।</div>'),
        function(root) {
          var selHex = curHex;
          root.querySelectorAll('[data-whex]').forEach(function(b) {
            b.onclick = function() {
              selHex = b.getAttribute('data-whex');
              root.querySelectorAll('[data-whex]').forEach(function(x) { x.classList.toggle('active', x === b); });
            };
          });
          document.getElementById('w-op-range').oninput = function(e) {
            document.getElementById('w-op-lbl').textContent = FS.toBn(e.target.value) + '%';
          };
          document.getElementById('btn-w-apply').onclick = function() {
            var op = Number(document.getElementById('w-op-range').value || 92);
            localStorage.setItem('fs_v1::global::widget_bg', selHex);
            localStorage.setItem('fs_v1::global::widget_op', String(op));
            if (global.FriendsBridge && typeof global.FriendsBridge.saveWidgetStyle === 'function') {
              global.FriendsBridge.saveWidgetStyle(selHex, op);
            }
            FS.UI.toast('গ্লাস উইজেট স্টাইল আপডেট হয়েছে ✓');
          };
          if (document.getElementById('btn-pt-copy')) {
            document.getElementById('btn-pt-copy').onclick = function() {
              if (navigator.clipboard) navigator.clipboard.writeText(portalUrl).then(function() { FS.UI.toast('ওয়েব পোর্টাল লিংক কপি হয়েছে ✓'); });
            };
          }
          if (document.getElementById('btn-pt-open')) {
            document.getElementById('btn-pt-open').onclick = function() {
              if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(portalUrl);
              else window.open(portalUrl, '_blank');
            };
          }
        }
      );
    }
  };

  function openSingleEntryEditModal(tx, memberName) {
    var isVoid = String(tx.is_voided) === 'yes';
    FS.UI.openModal('এন্ট্রি সংশোধন — ' + tx.tx_id,
      '<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">সদস্য: <strong>' + FS.esc(memberName) + '</strong> • ধরন: <strong>' + FS.esc(FS.TX_TYPE_LABELS[tx.type] || tx.type) + '</strong></div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">টাকার পরিমাণ (৳)</label><input id="se-amt" type="number" class="neo-input" value="' + Number(tx.amount || 0) + '" /></div>' +
        '<div><label class="field-lbl">ওয়ালেট মাধ্যম</label><select id="se-acc" class="neo-select">' +
          ['cash', 'bkash', 'nagad', 'bank'].map(function(k) {
            return '<option value="' + k + '" ' + (tx.account_type === k ? 'selected' : '') + '>' + FS.WALLET_LABELS[k] + '</option>';
          }).join('') +
        '</select></div>' +
      '</div>' +
      '<label class="field-lbl">মাস / পিরিয়ড (YYYY-MM)</label><input id="se-per" class="neo-input" value="' + FS.esc(FS.normalizePeriod(tx.period || '')) + '" />' +
      '<label class="field-lbl">নোট</label><input id="se-note" class="neo-input" value="' + FS.esc(tx.note || '') + '" />' +
      '<label class="field-lbl">সংশোধনের কারণ (অডিট লগের জন্য)</label><input id="se-rsn" class="neo-input" placeholder="যেমন: ভুল অঙ্ক ঠিক করা হলো" />' +
      '<label class="row-gap" style="margin:10px 0;cursor:pointer;"><input type="checkbox" id="se-void" ' + (isVoid ? 'checked' : '') + ' /> <span>লেনদেনটি বাতিল (Void) মার্ক করুন</span></label>' +
      '<button id="btn-se-save" class="btn btn-coral" style="width:100%;margin-top:8px;">নিরাপদে আপডেট করুন</button>',
      function() {
        document.getElementById('btn-se-save').onclick = async function() {
          var r = await FS.Api.call('ledger_edit_safe', {
            somity_id: FS.App.activeSomityId,
            tx_id: tx.tx_id,
            amount: Number(document.getElementById('se-amt').value || 0),
            account_type: document.getElementById('se-acc').value,
            period: document.getElementById('se-per').value.trim(),
            note: document.getElementById('se-note').value.trim(),
            reason: document.getElementById('se-rsn').value.trim(),
            is_voided: document.getElementById('se-void').checked
          });
          FS.UI.toast(r.ok ? r.message : (r.error || 'সংশোধন ব্যর্থ'));
          if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
        };
      }
    );
  }
})(window);


/* === MODULE: entries/runtime.entry.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  FS.App = {
    activeSomityId: null,
    activeTab: 'home',
    inAppAdmin: false,
    chatPollTimer: null,
    lastKnownMsgCount: 0,

    init: function() {
      FS.setTheme(FS.getTheme());
      if (global.FriendsBridge && typeof global.FriendsBridge.saveApiConfig === 'function') {
        global.FriendsBridge.saveApiConfig(FS.getApiUrl());
      }
      document.querySelectorAll('.nav-ico').forEach(function(el) {
        el.innerHTML = FSIcons.svg(el.getAttribute('data-ico'), 20);
      });
      var syncBtn = document.getElementById('btn-sync-now');
      if (syncBtn) syncBtn.innerHTML = FSIcons.svg('sync', 18);
      FS.App.updateHeader();

      document.getElementById('btn-somity-switch').onclick = function() {
        FS.Launcher.openQuickSwitcherModal();
      };
      if (syncBtn) {
        syncBtn.onclick = function() {
          FS.UI.toast('সিঙ্ক হচ্ছে...');
          FS.App.refreshActive(true);
        };
      }
      document.getElementById('btn-theme-toggle').onclick = function() {
        FS.setTheme(FS.getTheme() === 'dark-glass' ? 'neoglass-light' : 'dark-glass');
        FS.App.updateHeader();
      };
      document.getElementById('btn-mode-toggle').onclick = function() {
        FS.setUiMode(FS.getUiMode() === 'pro' ? 'simple' : 'pro');
        FS.App.updateHeader();
        FS.App.renderCurrentTab();
      };
      document.querySelectorAll('.bottom-nav .nav-item').forEach(function(btn) {
        btn.onclick = function() { FS.App.switchTab(btn.getAttribute('data-tab')); };
      });

      document.addEventListener('visibilitychange', function() {
        if (document.hidden) FS.App.stopChatPoll();
        else if (FS.App.activeSomityId && FS.App.activeTab === 'chat') FS.App.startChatPoll();
      });

      if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0 && location.hostname !== 'appassets.androidplatform.net') {
        navigator.serviceWorker.register('./sw.js').catch(function() {});
      }

      if (FS.AppLock) {
        FS.AppLock.initResumeGuard();
        FS.AppLock.checkAndShowIfNeeded(false);
      }
      if (FS.Updater) FS.Updater.checkAndEnforce();
      FS.App.route();
    },

    updateHeader: function() {
      var modeBtn = document.getElementById('btn-mode-toggle');
      if (modeBtn) modeBtn.textContent = FS.getUiMode() === 'pro' ? 'Pro' : 'Simple';
      var themeBtn = document.getElementById('btn-theme-toggle');
      if (themeBtn) themeBtn.innerHTML = FSIcons.svg(FS.getTheme() === 'dark-glass' ? 'sun' : 'moon', 18);
    },

    updateSyncIndicator: function() {
      var syncBtn = document.getElementById('btn-sync-now');
      if (!syncBtn) return;
      var session = FS.Auth.getSession();
      var uid = session && session.user ? session.user.user_id : '';
      var p = (uid && FS.App.activeSomityId) ? FS.Sync.getPendingCount(uid, FS.App.activeSomityId) : 0;
      syncBtn.style.color = p > 0 ? '#FA5238' : '';
      syncBtn.title = p > 0 ? (FS.toBn(p) + 'টি অফলাইন এন্ট্রি পেন্ডিং — ট্যাপ করে সিঙ্ক করুন') : 'সব ডেটা সিঙ্কড';
    },

    updateUnreadBadge: function() {
      var chatBtn = document.querySelector('.bottom-nav .nav-item[data-tab="chat"]');
      if (!chatBtn) return;
      var old = document.getElementById('nav-chat-badge');
      if (old) old.remove();
      var session = FS.Auth.getSession();
      if (!session || !session.user || !FS.App.activeSomityId || !FS.Chat) return;
      var state = FS.Store.getSomityState(session.user.user_id, FS.App.activeSomityId);
      var cnt = FS.Chat.getUnreadCount(session.user.user_id, FS.App.activeSomityId, state);
      if (cnt > 0 && FS.App.activeTab !== 'chat') {
        var b = document.createElement('span');
        b.id = 'nav-chat-badge';
        b.className = 'nav-unread-badge';
        b.textContent = FS.toBn(cnt > 99 ? '99+' : cnt);
        chatBtn.appendChild(b);
      }
    },

    afterAuth: function() {
      FS.App.stopChatPoll();
      FS.App.activeSomityId = null;
      if (FS.AppLock) {
        FS.AppLock.initResumeGuard();
        FS.AppLock.checkAndShowIfNeeded(false);
      }
      if (FS.Updater) FS.Updater.checkAndEnforce();
      FS.App.route();
    },

    openAppAdmin: function() {
      if (!FS.Auth.isAppAdmin()) return;
      FS.App.stopChatPoll();
      FS.App.activeSomityId = null;
      FS.App.inAppAdmin = true;
      if (FS.AppLock) {
        FS.AppLock.initResumeGuard();
        FS.AppLock.checkAndShowIfNeeded(false);
      }
      if (FS.Updater) FS.Updater.checkAndEnforce();
      FS.App.route();
    },

    exitAppAdmin: function() {
      FS.App.inAppAdmin = false;
      if (FS.AppLock) {
        FS.AppLock.initResumeGuard();
        FS.AppLock.checkAndShowIfNeeded(false);
      }
      if (FS.Updater) FS.Updater.checkAndEnforce();
      FS.App.route();
    },

    route: function() {
      var session = FS.Auth.getSession();
      var vAuth = document.getElementById('view-auth');
      var vLn = document.getElementById('view-launcher');
      var vSa = document.getElementById('view-app-admin');
      var vWs = document.getElementById('view-workspace');

      if (!session || !session.user) {
        FS.App.stopChatPoll();
        FS.App.inAppAdmin = false;
        vAuth.classList.remove('hidden');
        vLn.classList.add('hidden');
        if (vSa) vSa.classList.add('hidden');
        vWs.classList.add('hidden');
        FS.Launcher.renderAuth();
        return;
      }
      if (FS.App.inAppAdmin && FS.Auth.isAppAdmin()) {
        FS.App.stopChatPoll();
        vAuth.classList.add('hidden');
        vLn.classList.add('hidden');
        if (vSa) vSa.classList.remove('hidden');
        vWs.classList.add('hidden');
        if (FS.AppAdmin) FS.AppAdmin.render(vSa);
        return;
      }
      if (!FS.App.activeSomityId) {
        FS.App.stopChatPoll();
        vAuth.classList.add('hidden');
        vLn.classList.remove('hidden');
        if (vSa) vSa.classList.add('hidden');
        vWs.classList.add('hidden');
        FS.Launcher.renderLauncher();
        return;
      }
      vAuth.classList.add('hidden');
      vLn.classList.add('hidden');
      if (vSa) vSa.classList.add('hidden');
      vWs.classList.remove('hidden');
      FS.App.renderCurrentTab();
    },

    openSomity: async function(somityId, initialTab) {
      FS.App.stopChatPoll();
      FS.App.activeSomityId = somityId;
      FS.App.activeTab = initialTab || 'home';
      FS.App.lastKnownMsgCount = 0;
      document.querySelectorAll('.bottom-nav .nav-item').forEach(function(b) {
        b.classList.toggle('active', b.getAttribute('data-tab') === FS.App.activeTab);
      });
      FS.App.route();
      await FS.App.refreshActive(true);
      if (FS.App.activeTab === 'chat') FS.App.startChatPoll();
    },

    switchTab: function(tab) {
      FS.App.activeTab = tab;
      document.querySelectorAll('.bottom-nav .nav-item').forEach(function(b) {
        b.classList.toggle('active', b.getAttribute('data-tab') === tab);
      });
      if (tab === 'chat') FS.App.startChatPoll();
      else FS.App.stopChatPoll();
      FS.App.renderCurrentTab();
    },

    lastSeenPingTs: {},

    startChatPoll: function() {
      FS.App.stopChatPoll();
      FS.App.chatPollTimer = setInterval(async function() {
        if (document.hidden || !FS.App.activeSomityId || FS.App.activeTab !== 'chat') return;
        var sid = FS.App.activeSomityId;
        var session = FS.Auth.getSession();
        var uid = session && session.user ? session.user.user_id : '';
        if (!uid) return;

        if (FS.Sync.getPendingCount(uid, sid) > 0) {
          await FS.Sync.flushChatFast(sid);
          return;
        }

        var pingRes = await FS.Api.fastPing(sid);
        if (!pingRes || !pingRes.ok) return;
        var ev = pingRes.pings && pingRes.pings[sid];
        var newTs = ev ? Number(ev.ts || 0) : 0;
        var prevTs = Number(FS.App.lastSeenPingTs[sid] || 0);
        if (newTs > prevTs) {
          FS.App.lastSeenPingTs[sid] = newTs;
          var pullRes = await FS.Sync.pullChatFast(sid, false);
          if (pullRes && pullRes.ok && pullRes.changed && pullRes.newLen > pullRes.prevLen) {
            var newest = (pullRes.state.chat || []).slice(-1)[0];
            if (newest && newest.sender_id !== uid && !newest._pending) {
              FS.playChime();
            }
          }
        }
      }, 4500);
    },

    stopChatPoll: function() {
      if (FS.App.chatPollTimer) {
        clearInterval(FS.App.chatPollTimer);
        FS.App.chatPollTimer = null;
      }
    },

    refreshActive: async function(fullPull, silent) {
      if (!FS.App.activeSomityId) return;
      var session = FS.Auth.getSession();
      var uid = session && session.user ? session.user.user_id : '';
      var prevState = uid ? FS.Store.getSomityState(uid, FS.App.activeSomityId) : null;
      var prevCount = prevState && prevState.chat ? prevState.chat.length : 0;

      var res = await FS.Sync.flushAndPull(FS.App.activeSomityId, !!fullPull);
      if (res && res.ok) {
        var nextChat = (res.state && res.state.chat) || [];
        if (nextChat.length > prevCount && prevCount > 0) {
          var newest = nextChat[nextChat.length - 1];
          if (newest && newest.sender_id !== uid) {
            FS.playChime();
            if (FS.App.activeTab !== 'chat') {
              FS.UI.toast('নতুন বার্তা (' + newest.sender_name + '): ' + String(newest.text || '').slice(0, 45));
            }
          }
        }
        // Only re-render during silent background poll if chat count actually changed (keeps input focus smooth!)
        if (!silent || nextChat.length !== prevCount) {
          FS.App.renderCurrentTab();
        } else {
          FS.App.updateUnreadBadge();
        }
      } else if (!silent && res && res.error) {
        FS.UI.toast(res.error);
      }
    },

    renderCurrentTab: function() {
      var session = FS.Auth.getSession();
      if (!session || !session.user || !FS.App.activeSomityId) return;
      var state = FS.Store.getSomityState(session.user.user_id, FS.App.activeSomityId);
      var st = state.settings || {};

      document.getElementById('hdr-somity-name').textContent = st.name || 'সমিতি';
      document.getElementById('hdr-somity-icon').src = st.icon_data_url || './icon-192.png';

      var body = document.getElementById('workspace-body');
      if (FS.App.activeTab === 'home' && FS.SomityHome) FS.SomityHome.render(body, state);
      else if (FS.App.activeTab === 'ledger' && FS.Ledger) FS.Ledger.render(body, state);
      else if (FS.App.activeTab === 'chat' && FS.Chat) FS.Chat.render(body, state);
      else if (FS.App.activeTab === 'somity' && FS.MembersPolicy) FS.MembersPolicy.render(body, state);

      FS.App.updateUnreadBadge();
      FS.App.updateSyncIndicator();
    }
  };

  global.openFromAndroidNotification = function(somityId, tab) {
    if (somityId) FS.App.openSomity(somityId, tab || 'chat');
  };

  document.addEventListener('DOMContentLoaded', FS.App.init);
})(window);

