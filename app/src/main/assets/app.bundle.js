/* Friends Somity Modular Bundle */
"use strict";

/* === MODULE: core/config.js === */
(function(global) {
  'use strict';
  var BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  var FS = global.FS = global.FS || {};

  FS.APP_VERSION = '1.0.1';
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
    return d;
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

  FS.WALLET_LABELS = { cash: 'নগদ (Cash)', bkash: 'বিকাশ (bKash)', nagad: 'নগদ অ্যাপ (Nagad)', bank: 'ব্যাংক (Bank)' };
  FS.ROLE_LABELS = { owner: 'প্রতিষ্ঠাতা (Owner)', admin: 'এডমিন (Admin)', cashier: 'কোষাধ্যক্ষ (Cashier)', officer: 'মাঠকর্মী (Officer)', member: 'সদস্য (Member)' };
  FS.SOMITY_TYPE_LABELS = {
    monthly_savings: 'মাসিক সঞ্চয় সমিতি',
    weekly_loan: 'সাপ্তাহিক কিস্তি ও ঋণ',
    tan_somity: 'টান সমিতি (লটারি/ড্র)'
  };
  FS.TX_TYPE_LABELS = {
    installment: 'কিস্তি আদায়',
    deposit: 'সাধারণ সঞ্চয়',
    fine: 'বিলম্ব জরিমানা',
    withdraw: 'সঞ্চয় উত্তোলন',
    loan_disburse: 'ঋণ বিতরণ',
    loan_repay: 'ঋণের কিস্তি',
    office_income: 'অফিস আয়',
    office_expense: 'অফিস ব্যয়',
    dividend: 'শেয়ার লভ্যাংশ'
  };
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

  function getLocalDB() {
    return FS.Store.getGlobal('local_cloud_db', {
      users: [],
      somities: {},
      join_requests: [],
      pin_resets: []
    });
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

    if (action === 'somity_create') {
      var name = String(body.name || '').trim();
      if (name.length < 2) return { ok: false, error: 'সমিতির নাম কমপক্ষে ২ অক্ষরের দিন' };
      var sid = 'SM_' + Math.random().toString(36).slice(2, 8).toUpperCase();
      var code = 'FS-' + Math.floor(1000 + Math.random() * 9000);
      var settings = {
        somity_id: sid,
        name: name,
        invite_code: code,
        somity_type: body.somity_type || 'monthly_savings',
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
      db.somities[sid] = {
        settings: settings,
        policies: [{ version: 1, rules_json: JSON.stringify({ installment: settings.installment_amount, due_day: settings.due_day, fine: settings.late_fine, max_loan_multiplier: settings.max_loan_multiplier }), clauses_bn: JSON.stringify(clauses), updated_by: curUser.name, updated_at: now }],
        policy_acks: [{ ack_id: FS.uuid('ACK'), member_id: 'M_001', user_id: uid, policy_version: 1, acked_at: now }],
        accounts_summary: [{ account_type: 'cash', balance: 0 }, { account_type: 'bkash', balance: 0 }, { account_type: 'nagad', balance: 0 }, { account_type: 'bank', balance: 0 }],
        members: [{ member_id: 'M_001', user_id: uid, phone: curUser.phone, name: curUser.name, member_no: '001', shares: 1, role: 'owner', status: 'active', area: 'মূল শাখা', nominee_json: '{}', photo_url: '', joined_at: now, updated_at: now }],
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
    var myMem = (sObj.members || []).find(function(m) { return m.user_id === uid && m.status === 'active'; });
    if (!myMem) return { ok: false, error: 'আপনি এই সমিতির সক্রিয় সদস্য নন' };
    var isOwner = myMem.role === 'owner';
    var isAdmin = isOwner || myMem.role === 'admin';

    if (action === 'somity_update_settings') {
      if (!isAdmin) return { ok: false, error: 'সেটিংস বদলানোর অনুমতি শুধু Owner/Admin-এর' };
      var patch = body.settings || {};
      ['name', 'somity_type', 'installment_amount', 'due_day', 'late_fine', 'max_loan_multiplier', 'icon_data_url', 'seal_data_url', 'signature_data_url', 'modules'].forEach(function(k) {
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
      var mRole = ['member', 'officer', 'cashier', 'admin'].indexOf(body.role) !== -1 ? body.role : 'member';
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
        joined_at: now,
        updated_at: now
      };
      sObj.members.push(mem);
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
      if (body.role && isOwner && tm.role !== 'owner' && ['member', 'officer', 'cashier', 'admin'].indexOf(body.role) !== -1) {
        tm.role = body.role;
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

    if (action === 'sync_pull') {
      var pReqs = db.join_requests.filter(function(r) { return r.somity_id === targetSomityId && r.status === 'pending'; });
      return {
        ok: true, server_ts: now, role: myMem.role,
        settings: sObj.settings, policies: sObj.policies, policy_acks: sObj.policy_acks,
        accounts_summary: sObj.accounts_summary || [],
        members: sObj.members, ledger: sObj.ledger, loans: sObj.loans,
        schemes: sObj.schemes,
        chat: (['owner', 'admin', 'cashier'].indexOf(myMem.role) !== -1)
          ? sObj.chat
          : (sObj.chat || []).filter(function(cm) { return cm.channel !== 'admin_room'; }),
        audit: sObj.audit,
        join_requests: isAdmin ? pReqs : [],
        is_delta: false
      };
    }

    if (action === 'sync_push') {
      var ops = Array.isArray(body.ops) ? body.ops : [];
      var applied = [];
      var isStaff = ['owner', 'admin', 'cashier', 'officer'].indexOf(myMem.role) !== -1;
      var isCashierPlus = ['owner', 'admin', 'cashier'].indexOf(myMem.role) !== -1;
      var ledgerTouched = false;

      ops.forEach(function(op, idx) {
        var uuid = String(op.client_uuid || '');
        var kind = String(op.kind || '');
        var p = op.payload || {};

        if (kind === 'ledger_add') {
          if (!isStaff) return;
          var amt = Number(p.amount || 0);
          if (amt <= 0) { applied.push(uuid); return; }
          if (!sObj.ledger.some(function(x) { return x.client_uuid === uuid; })) {
            var acc = ['cash', 'bkash', 'nagad', 'bank'].indexOf(p.account_type) !== -1 ? p.account_type : 'cash';
            sObj.ledger.push({
              tx_id: FS.uuid('TX') + '_' + idx,
              client_uuid: uuid,
              member_id: String(p.member_id || ''),
              type: String(p.type || 'installment'),
              amount: amt,
              account_type: acc,
              period: String(p.period || FS.curPeriod()),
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
                  period: String(p.period || FS.curPeriod()),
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
          if (ch === 'announcements' && !isAdmin) return;
          if (ch === 'admin_room' && !isCashierPlus) return;
          if (!sObj.chat.some(function(x) { return x.client_uuid === uuid; })) {
            sObj.chat.push({
              msg_id: FS.uuid('MSG') + '_' + idx,
              client_uuid: uuid,
              channel: ch,
              sender_id: uid,
              sender_name: curUser.name,
              text: String(p.text || '').slice(0, 1200),
              reply_to: String(p.reply_to || ''),
              poll_json: p.poll ? JSON.stringify(p.poll) : '',
              is_pinned: p.is_pinned ? 'yes' : 'no',
              created_at: now + idx,
              updated_at: now + idx
            });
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
          if (['installment', 'deposit', 'fine', 'office_income', 'loan_repay'].indexOf(tx.type) !== -1) w[a] += v;
          else if (['withdraw', 'office_expense', 'loan_disburse'].indexOf(tx.type) !== -1) w[a] -= v;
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
          session_token: res.session_token,
          offline_pin_hash: pinHash,
          somities: res.somities || [],
          last_login_at: Date.now()
        });
        return res;
      }
      // Offline PIN unlock fallback if this phone already has a verified cached session
      var cached = FS.Store.getGlobal('last_offline_auth', null);
      if (res.offline && cached && cached.user && cached.user.phone === ph && cached.offline_pin_hash === pinHash) {
        FS.Auth.saveSession(cached);
        return { ok: true, offline_unlock: true, user: cached.user, somities: cached.somities || [] };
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

        var next = {
          role: pullRes.role || cur.role,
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
          join_requests: pullRes.join_requests || [],
          last_sync_ts: pullRes.server_ts || Date.now()
        };
        FS.Store.saveSomityState(uid, somityId, next);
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
      var apiUrl = FS.getApiUrl();
      el.innerHTML =
        '<div style="text-align:center;margin:18px 0 16px;">' +
          '<img src="./icon-192.png" width="76" height="76" style="border-radius:22px;box-shadow:var(--shadow-out);" alt="লোগো" />' +
          '<h1 style="margin:10px 0 2px;font-size:21px;">ফ্রেন্ডস সমবায় সমিতি</h1>' +
          '<div class="muted">পাবলিক মাল্টি-সমিতি হিসাব, নীতিমালা ও চ্যাট</div>' +
        '</div>' +
        '<div class="neo-card">' +
          '<div class="seg-tabs">' +
            '<button class="seg-tab active" data-auth-tab="login">লগইন</button>' +
            '<button class="seg-tab" data-auth-tab="register">নতুন অ্যাকাউন্ট</button>' +
            '<button class="seg-tab" data-auth-tab="forgot">PIN ভুলে গেছি</button>' +
          '</div>' +
          '<div id="auth-form-slot"></div>' +
        '</div>' +
        '<div class="glass-card row-between">' +
          '<div class="row-gap">' +
            '<span class="status-dot ' + (apiUrl ? '' : 'offline') + '"></span>' +
            '<div>' +
              '<div style="font-weight:700;font-size:13px;">' + (apiUrl ? 'ক্লাউড সিঙ্ক যুক্ত আছে' : 'লোকাল অফলাইন মোড') + '</div>' +
              '<div class="muted">' + (apiUrl ? 'Google Apps Script সক্রিয়' : 'এখনই শুরু করুন, পরে GAS URL যোগ করা যাবে') + '</div>' +
            '</div>' +
          '</div>' +
          '<button class="btn btn-sm" id="btn-cfg-server">সার্ভার</button>' +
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
      document.getElementById('btn-cfg-server').onclick = FS.Launcher.openServerConfigModal;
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
        '<div class="grid-2" style="margin-top:12px;">' +
          '<button id="btn-acc-srv" class="btn btn-sm">সার্ভার সেটআপ</button>' +
          '<button id="btn-acc-out" class="btn btn-sm btn-danger">লগআউট</button>' +
        '</div>',
        function() {
          document.getElementById('btn-cp-save').onclick = async function() {
            var res = await FS.Auth.changePin(document.getElementById('cp-old').value, document.getElementById('cp-new').value);
            FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
            if (res.ok) FS.UI.closeModal();
          };
          document.getElementById('btn-acc-srv').onclick = function() { FS.UI.closeModal(); FS.Launcher.openServerConfigModal(); };
          document.getElementById('btn-acc-out').onclick = async function() {
            FS.UI.closeModal();
            await FS.Auth.logout();
            FS.App.activeSomityId = null;
            FS.App.route();
          };
        }
      );
    },

    renderLauncher: async function() {
      var session = FS.Auth.getSession();
      if (!session || !session.user) return FS.App.route();
      var el = document.getElementById('view-launcher');

      // Silently refresh membership list
      var meRes = await FS.Api.call('me', {});
      if (meRes.ok && Array.isArray(meRes.somities)) {
        session.somities = meRes.somities;
        FS.Auth.saveSession(session);
      }

      var list = session.somities || [];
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
            '<div class="row-gap" style="gap:6px;"><span class="status-dot ' + (FS.Api.isCloudMode() ? '' : 'offline') + '"></span><span class="muted">' + (FS.Api.isCloudMode() ? 'ক্লাউড সিঙ্ক সক্রিয়' : 'অফলাইন লোকাল মোড') + '</span></div>' +
            '<h2 style="margin:2px 0 0;font-size:20px;">' + FS.esc(session.user.name) + '</h2>' +
            '<div class="muted">' + FS.toBn(session.user.phone) + '</div>' +
          '</div>' +
          '<div class="row-gap">' +
            '<button id="btn-ln-theme" class="btn btn-icon" title="থিম">' + FSIcons.svg(FS.getTheme() === 'dark-glass' ? 'sun' : 'moon', 18) + '</button>' +
            '<button id="btn-ln-acc" class="btn btn-icon" title="অ্যাকাউন্ট">' + FSIcons.svg('settings', 18) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="grid-2" style="margin-bottom:16px;">' +
          '<button id="btn-create-somity" class="btn btn-coral">' + FSIcons.svg('plus', 18) + ' নতুন সমিতি খুলুন</button>' +
          '<button id="btn-join-code" class="btn btn-gold">' + FSIcons.svg('key', 18) + ' কোড দিয়ে যোগ দিন</button>' +
        '</div>' +
        '<div class="row-between" style="margin:8px 0 10px;">' +
          '<span style="font-weight:700;color:var(--text-sub);">আমার সমিতিসমূহ (' + FS.toBn(list.length) + ')</span>' +
          '<button id="btn-ln-refresh" class="btn btn-sm">' + FSIcons.svg('sync', 14) + ' রিফ্রেশ</button>' +
        '</div>' +
        cardsHtml;

      el.querySelectorAll('[data-open-somity]').forEach(function(c) {
        c.onclick = function() { FS.App.openSomity(c.getAttribute('data-open-somity')); };
      });
      document.getElementById('btn-create-somity').onclick = FS.Launcher.openCreateWizard;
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
            draft.installment_amount = Math.max(10, Number(document.getElementById('cw-amt').value || 500));
            draft.due_day = Math.max(1, Math.min(28, Number(document.getElementById('cw-due').value || 10)));
            draft.late_fine = Math.max(0, Number(document.getElementById('cw-fine').value || 50));
            draft.max_loan_multiplier = Math.max(1, Number(document.getElementById('cw-loanx').value || 3));
          }
        } else {
          root.innerHTML = stepsBar +
            '<div class="neo-inset" style="margin-bottom:10px;">' +
              '<strong>' + FS.esc(draft.name) + '</strong> • ' + FS.esc(FS.SOMITY_TYPE_LABELS[draft.somity_type] || '') +
              '<div class="muted">কিস্তি: ' + FS.taka(draft.installment_amount) + ' • শেষ তারিখ: ' + FS.toBn(draft.due_day) + ' • জরিমানা: ' + FS.taka(draft.late_fine) + '</div>' +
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


/* === MODULE: modules/somity-home/index.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  FS.LedgerCalc = {
    compute: function(state, targetPeriod) {
      var wallets = { cash: 0, bkash: 0, nagad: 0, bank: 0 };
      var memberSavings = {};
      var memberAdvanceCredit = {};
      var paidInPeriod = {};
      var totalSavings = 0;
      var totalFines = 0;
      var totalOfficeIn = 0;
      var totalOfficeOut = 0;
      var totalLoanDisbursed = 0;
      var totalLoanRepaid = 0;
      var totalDividend = 0;
      var period = targetPeriod || FS.curPeriod();
      var todayStr = FS.formatDateBn(Date.now());
      var todayCollected = 0;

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
            memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
            if (tx.period === period) {
              paidInPeriod[tx.member_id] = (paidInPeriod[tx.member_id] || 0) + amt;
              if (String(tx.is_advance) === 'yes') {
                memberAdvanceCredit[tx.member_id] = (memberAdvanceCredit[tx.member_id] || 0) + amt;
              }
            }
          }
          if (isToday) todayCollected += amt;
        } else if (t === 'withdraw') {
          wallets[acc] -= amt;
          totalSavings -= amt;
          if (tx.member_id) memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) - amt;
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
        } else if (t === 'loan_disburse') {
          wallets[acc] -= amt;
          totalLoanDisbursed += amt;
        } else if (t === 'loan_repay') {
          wallets[acc] += amt;
          totalLoanRepaid += amt;
          if (isToday) todayCollected += amt;
        } else if (t === 'dividend') {
          totalDividend += amt;
          if (tx.member_id) memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
        }
      });

      var activeLoansCount = 0;
      var totalLoansReceivable = 0;
      (state.loans || []).forEach(function(ln) {
        if (ln.status === 'active') {
          activeLoansCount++;
          var totalDue = Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100);
          totalLoansReceivable += Math.max(0, totalDue - Number(ln.paid_amount || 0));
        }
      });

      var liquidTotal = wallets.cash + wallets.bkash + wallets.nagad + wallets.bank;
      var loanCashNetOut = totalLoanDisbursed - totalLoanRepaid;
      var netProfit = totalFines + totalOfficeIn - totalOfficeOut - totalDividend;

      // Exact Double-Entry Identity:
      // Assets (Liquid Wallets + Net Loan Cash Out) === Equities (Member Savings + Undistributed Net Profit)
      var assetsSide = Math.round(liquidTotal + loanCashNetOut);
      var equitySide = Math.round(totalSavings + totalDividend + netProfit);
      var doubleEntryDiff = Math.abs(assetsSide - equitySide);
      var doubleEntryOk = doubleEntryDiff === 0;

      var totalFund = Math.round(liquidTotal + totalLoansReceivable);
      var activeMembers = (state.members || []).filter(function(m) { return m.status === 'active'; });
      var instAmt = Number((state.settings || {}).installment_amount || 500);
      var expectedMonthly = activeMembers.reduce(function(acc, m) {
        return acc + (Math.max(1, Number(m.shares || 1)) * instAmt);
      }, 0);

      var collectedMonthly = 0;
      var defaulters = [];
      var paidMembers = [];

      activeMembers.forEach(function(m) {
        var req = Math.max(1, Number(m.shares || 1)) * instAmt;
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
        totalLoansReceivable: Math.round(totalLoansReceivable),
        activeLoansCount: activeLoansCount,
        netProfit: Math.round(netProfit),
        todayCollected: Math.round(todayCollected),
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

  FS.SomityHome = {
    render: function(container, state) {
      var session = FS.Auth.getSession();
      var myUid = session && session.user ? session.user.user_id : '';
      var myMem = (state.members || []).find(function(m) { return m.user_id === myUid && m.status === 'active'; });
      var c = FS.LedgerCalc.compute(state);
      var mySavings = myMem ? (c.memberSavings[myMem.member_id] || 0) : 0;
      var isStaff = ['owner', 'admin', 'cashier', 'officer'].indexOf(state.role) !== -1;
      var isAdmin = ['owner', 'admin'].indexOf(state.role) !== -1;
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
              '<div class="muted">চলতি মাস (' + FS.toBn(c.period) + ')</div>' +
              '<div style="font-weight:700;font-size:16px;">মাসিক কিস্তি আদায়ের হার</div>' +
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
              '<div class="row-between" style="margin-top:4px;"><span class="muted">নিট মুনাফা (জরিমানা + আয় - ব্যয়)</span><strong style="color:var(--accent-green);">' + FS.taka(c.netProfit) + '</strong></div>' +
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

      // 5. Staff Quick Actions
      if (isStaff) {
        html +=
          '<div class="grid-2" style="margin-bottom:14px;">' +
            '<button id="qa-collect" class="btn btn-coral">' + FSIcons.svg('plus', 16) + ' কিস্তি / জমা এন্ট্রি</button>' +
            '<button id="qa-ledger" class="btn btn-gold">' + FSIcons.svg('ledger', 16) + ' পূর্ণ হিসাব ও রসিদ</button>' +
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
            '<span class="badge badge-coral">শেষ তারিখ: ' + FS.toBn((state.settings || {}).due_day || 10) + '</span>' +
          '</div>' +
          (c.defaulters.length === 0
            ? '<div class="neo-inset muted-center" style="color:var(--accent-green);font-weight:700;">সকল সদস্য চলতি মাসের কিস্তি পরিশোধ করেছেন ✓</div>'
            : c.defaulters.slice(0, isPro ? 60 : 8).map(function(item) {
                var m = item.member;
                return '<div class="matrix-row">' +
                  '<div>' +
                    '<div style="font-weight:700;">' + FS.esc(m.name) + ' <span class="muted">#' + FS.esc(m.member_no) + '</span></div>' +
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

      container.innerHTML = html;

      if (document.getElementById('hm-go-pol')) {
        document.getElementById('hm-go-pol').onclick = function() { FS.MembersPolicy.setSubTab('policy'); FS.App.switchTab('somity'); };
      }
      if (document.getElementById('hm-go-reqs')) {
        document.getElementById('hm-go-reqs').onclick = function() { FS.MembersPolicy.setSubTab('members'); FS.App.switchTab('somity'); };
      }
      if (document.getElementById('qa-collect')) {
        document.getElementById('qa-collect').onclick = function() { FS.Ledger.openAddTxModal(state); };
      }
      if (document.getElementById('qa-ledger')) {
        document.getElementById('qa-ledger').onclick = function() { FS.App.switchTab('ledger'); };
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
      if (t.type === 'deposit' || t.type === 'installment' || t.type === 'dividend') bal += amt;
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
      var isAdmin = ['owner', 'admin'].indexOf(state.role) !== -1;
      if (activeSub === 'settings' && !isAdmin) activeSub = 'members';

      var pendingReqs = (state.join_requests || []).length;
      var reqBadge = (isAdmin && pendingReqs > 0) ? ' (' + FS.toBn(pendingReqs) + ')' : '';

      container.innerHTML =
        '<div class="seg-tabs">' +
          '<button class="seg-tab ' + (activeSub === 'members' ? 'active' : '') + '" data-mp="members">সদস্য' + reqBadge + '</button>' +
          '<button class="seg-tab ' + (activeSub === 'policy' ? 'active' : '') + '" data-mp="policy">নীতিমালা</button>' +
          '<button class="seg-tab ' + (activeSub === 'backup' ? 'active' : '') + '" data-mp="backup">ব্যাকআপ</button>' +
          (isAdmin ? '<button class="seg-tab ' + (activeSub === 'settings' ? 'active' : '') + '" data-mp="settings">সেটিংস</button>' : '') +
        '</div>' +
        '<div id="mp-slot"></div>';

      container.querySelectorAll('[data-mp]').forEach(function(b) {
        b.onclick = function() {
          activeSub = b.getAttribute('data-mp');
          FS.MembersPolicy.render(container, state);
        };
      });

      var slot = document.getElementById('mp-slot');
      if (activeSub === 'members') renderMembers(slot, state, isAdmin);
      else if (activeSub === 'policy') renderPolicy(slot, state, isAdmin);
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
                '<div style="font-weight:700;font-size:15px;">' + FS.esc(m.name) + ' <span class="muted">#' + FS.esc(m.member_no) + '</span></div>' +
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
          '<div class="row-gap" style="margin-top:10px;justify-content:flex-end;">' +
            '<a class="btn btn-sm" href="tel:' + FS.esc(m.phone) + '" style="text-decoration:none;">' + FSIcons.svg('phone', 14) + ' কল</a>' +
            '<button class="btn btn-sm btn-blue" data-passbook="' + FS.esc(m.member_id) + '">' + FSIcons.svg('book', 14) + ' পাসবই</button>' +
            (isAdmin ? '<button class="btn btn-sm btn-gold" data-edit-mem="' + FS.esc(m.member_id) + '">ম্যানেজ</button>' : '') +
          '</div>' +
        '</div>';
      }).join('');

      listBox.querySelectorAll('[data-passbook]').forEach(function(b) {
        b.onclick = function() { openDigitalPassbook(state, b.getAttribute('data-passbook')); };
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
        '<div><label class="field-lbl">নমিনির নাম</label><input id="am-nom-name" class="neo-input" placeholder="যেমন: ফাতেমা বেগম" /></div>' +
        '<div><label class="field-lbl">সম্পর্ক</label><input id="am-nom-rel" class="neo-input" placeholder="স্ত্রী / পুত্র / মাতা" /></div>' +
      '</div>' +
      '<label class="field-lbl">নমিনির মোবাইল নম্বর (ঐচ্ছিক)</label><input id="am-nom-phone" type="tel" class="neo-input" placeholder="01XXXXXXXXX" />' +
      '<label class="field-lbl">রোল নির্ধারণ</label>' +
      '<select id="am-role" class="neo-select">' +
        '<option value="member">সদস্য (Member)</option>' +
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
            '<div style="font-weight:700;font-size:15.5px;">' + FS.esc(m.name) + ' <span class="muted">#' + FS.esc(m.member_no) + '</span></div>' +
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
        '<label class="field-lbl">রোল পরিবর্তন (Owner Only)</label>' +
        '<select id="em-role" class="neo-select">' +
          ['member', 'officer', 'cashier', 'admin'].map(function(r) {
            return '<option value="' + r + '" ' + (m.role === r ? 'selected' : '') + '>' + FS.ROLE_LABELS[r] + '</option>';
          }).join('') +
        '</select>' : '') +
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
      (isOwner && m.role !== 'owner' && m.status === 'active' && m.user_id ?
        '<button id="btn-em-transfer" class="btn btn-blue" style="width:100%;margin-top:10px;">প্রতিষ্ঠাতা (Owner) দায়িত্ব হস্তান্তর করুন</button>' : ''),
      function() {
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
            role: roleEl ? roleEl.value : undefined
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
          '<span><strong>' + FS.esc(m.name) + '</strong> <span class="muted">#' + FS.esc(m.member_no) + '</span></span>' +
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
    var mods = Object.assign({ tan_somity: false, dps_fdr: false, officer_mode: false, office_finance: true }, st.modules || {});
    var patch = {};

    slot.innerHTML =
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 10px;">সমিতি ব্র্যান্ডিং (আইকন, সিল ও স্বাক্ষর)</h3>' +
        '<label class="field-lbl">সমিতির নাম</label>' +
        '<input id="st-name" class="neo-input" value="' + FS.esc(st.name || '') + '" />' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">প্রতি শেয়ার কিস্তি (৳)</label><input id="st-inst" type="number" class="neo-input" value="' + (st.installment_amount || 500) + '" /></div>' +
          '<div><label class="field-lbl">শেষ তারিখ (১-২৮)</label><input id="st-due" type="number" class="neo-input" value="' + (st.due_day || 10) + '" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">বিলম্ব জরিমানা (৳)</label><input id="st-fine" type="number" class="neo-input" value="' + (st.late_fine || 0) + '" /></div>' +
          '<div><label class="field-lbl">সর্বোচ্চ ঋণ (গুণ)</label><input id="st-loanx" type="number" class="neo-input" value="' + (st.max_loan_multiplier || 3) + '" /></div>' +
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
        ['office_finance', 'সমিতির অফিস আয়-ব্যয়']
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
      patch.installment_amount = Math.max(10, Number(document.getElementById('st-inst').value || 500));
      patch.due_day = Math.max(1, Math.min(28, Number(document.getElementById('st-due').value || 10)));
      patch.late_fine = Math.max(0, Number(document.getElementById('st-fine').value || 0));
      patch.max_loan_multiplier = Math.max(1, Number(document.getElementById('st-loanx').value || 3));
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
      var isStaff = ['owner', 'admin', 'cashier', 'officer'].indexOf(state.role) !== -1;
      var isCashierPlus = ['owner', 'admin', 'cashier'].indexOf(state.role) !== -1;
      var isAdmin = ['owner', 'admin'].indexOf(state.role) !== -1;

      var tabs = [
        ['tx', 'কিস্তি ও জমা'],
        ['loans', 'ঋণ ও EMI'],
        ['calendar', 'ক্যালেন্ডার ও রিপোর্ট']
      ];
      if (mods.tan_somity) tabs.push(['tan', 'টান সমিতি']);
      if (mods.dps_fdr) tabs.push(['dpsfdr', 'DPS/FDR']);
      if (mods.officer_mode) tabs.push(['officer', 'Officer']);
      if (isAdmin) tabs.push(['audit', 'লভ্যাংশ ও অডিট']);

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
            return '<option value="' + FS.esc(m.member_id) + '" ' + (m.member_id === preMemberId ? 'selected' : '') + '>' + FS.esc(m.name) + ' (#' + FS.esc(m.member_no) + ' • ' + FS.esc(m.area || 'সাধারণ') + ')</option>';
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
        '<label class="field-lbl">নোট / রেফারেন্স (ঐচ্ছিক)</label>' +
        '<input id="tx-note" class="neo-input" placeholder="যেমন: বিকাশ TrxID বা রসিদ নং" />' +
        '<button id="btn-tx-save" class="btn btn-coral" style="width:100%;margin-top:16px;">সেভ করুন ও রসিদ দেখুন</button>',
        function() {
          document.getElementById('btn-tx-save').onclick = async function() {
            var amt = Number(document.getElementById('tx-amt').value || 0);
            if (amt <= 0) return FS.UI.toast('সঠিক টাকার অঙ্ক দিন');
            var type = document.getElementById('tx-type').value;
            var mid = document.getElementById('tx-mem').value;
            if (['installment', 'deposit', 'withdraw'].indexOf(type) !== -1 && !mid) {
              return FS.UI.toast('সদস্যের জমা/উত্তোলনের জন্য সদস্য নির্বাচন করুন');
            }
            var session = FS.Auth.getSession();
            var payload = {
              type: type,
              member_id: mid,
              amount: amt,
              account_type: document.getElementById('tx-acc').value,
              period: document.getElementById('tx-period').value.trim() || FS.curPeriod(),
              is_advance: document.getElementById('tx-adv').checked,
              note: document.getElementById('tx-note').value.trim(),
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
              '<div><strong>' + FS.esc(m.name) + '</strong> <span class="muted">#' + FS.esc(m.member_no) + '</span>' +
              '<div class="muted">প্রদেয়: ' + FS.taka(item.required) + ' • বকেয়া: <strong style="color:var(--accent);">' + FS.taka(item.due) + '</strong></div></div>' +
              (isStaff ? '<button class="btn btn-sm btn-coral" data-mat-pay="' + FS.esc(m.member_id) + '" data-mat-amt="' + item.due + '">আদায়</button>' : '<span class="badge badge-coral">বকেয়া</span>') +
            '</div>';
          }).join('') +
          calc.paidMembers.map(function(item) {
            var m = item.member;
            return '<div class="matrix-row" style="opacity:0.85;">' +
              '<div><strong>' + FS.esc(m.name) + '</strong> <span class="muted">#' + FS.esc(m.member_no) + '</span>' +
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

  /* ==================== 2. LOANS & EMI CALCULATOR ==================== */
  function renderLoans(slot, state, isStaff, isCashierPlus) {
    var calc = FS.LedgerCalc.compute(state);
    var memMap = {};
    (state.members || []).forEach(function(m) { memMap[m.member_id] = m; });
    var loans = (state.loans || []).slice().sort(function(a, b) { return Number(b.disbursed_at) - Number(a.disbursed_at); });

    slot.innerHTML =
      '<div class="row-between" style="margin-bottom:12px;">' +
        '<div><strong>ঋণ ও EMI ব্যবস্থাপনা (' + FS.toBn(loans.length) + ')</strong><div class="muted">মোট বকেয়া ঋণ: ' + FS.taka(calc.totalLoansReceivable) + '</div></div>' +
        (isCashierPlus ? '<button id="btn-new-loan" class="btn btn-sm btn-gold">' + FSIcons.svg('plus', 15) + ' ঋণ বিতরণ</button>' : '') +
      '</div>' +
      (loans.length === 0
        ? '<div class="glass-card muted-center">এখনো কোনো ঋণ বিতরণ করা হয়নি।</div>'
        : loans.map(function(ln) {
            var m = memMap[ln.member_id] || { name: ln.member_id, phone: '' };
            var totalDue = Math.round(Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100));
            var emi = Math.round(totalDue / Math.max(1, Number(ln.emi_count || 1)));
            var paid = Math.round(Number(ln.paid_amount || 0));
            var rem = Math.max(0, totalDue - paid);
            var pct = totalDue > 0 ? Math.min(100, Math.round((paid / totalDue) * 100)) : 0;
            return '<div class="neo-card">' +
              '<div class="row-between">' +
                '<strong>' + FS.esc(m.name) + '</strong>' +
                '<span class="badge ' + (ln.status === 'closed' ? 'badge-green' : 'badge-coral') + '">' + (ln.status === 'closed' ? 'পরিশোধিত ✓' : 'চলমান') + '</span>' +
              '</div>' +
              '<div class="muted" style="margin:5px 0 8px;">আসল: ' + FS.taka(ln.principal) + ' • মুনাফা: ' + FS.toBn(ln.profit_rate) + '% • মোট প্রদেয়: ' + FS.taka(totalDue) + ' • কিস্তি (EMI): <strong>' + FS.taka(emi) + '</strong></div>' +
              '<div class="neo-prog-track"><div class="neo-prog-fill" style="width:' + pct + '%;"></div></div>' +
              '<div class="row-between" style="margin-top:8px;">' +
                '<span class="muted">আদায়: ' + FS.taka(paid) + ' • বাকি: <strong style="color:var(--accent);">' + FS.taka(rem) + '</strong></span>' +
                (isStaff && ln.status === 'active'
                  ? '<button class="btn btn-sm btn-green" data-repay="' + FS.esc(ln.loan_id) + '" data-rmid="' + FS.esc(ln.member_id) + '" data-emi="' + Math.min(emi, rem) + '">কিস্তি আদায়</button>'
                  : '') +
              '</div>' +
            '</div>';
          }).join('')
      );

    if (document.getElementById('btn-new-loan')) {
      document.getElementById('btn-new-loan').onclick = function() {
        var activeMems = (state.members || []).filter(function(m) { return m.status === 'active'; });
        var mult = Number((state.settings || {}).max_loan_multiplier || 3);
        FS.UI.openModal('নতুন ঋণ বিতরণ ও EMI ক্যালকুলেটর',
          '<label class="field-lbl">সদস্য নির্বাচন</label>' +
          '<select id="ln-mem" class="neo-select">' +
            activeMems.map(function(m) {
              var sav = calc.memberSavings[m.member_id] || 0;
              return '<option value="' + FS.esc(m.member_id) + '">' + FS.esc(m.name) + ' (সঞ্চয়: ' + FS.taka(sav) + ' | সীমা: ' + FS.taka(sav * mult) + ')</option>';
            }).join('') +
          '</select>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">ঋণের আসল (৳)</label><input id="ln-prin" type="number" class="neo-input" value="10000" /></div>' +
            '<div><label class="field-lbl">মুনাফা / সার্ভিস চার্জ (%)</label><input id="ln-rate" type="number" class="neo-input" value="10" /></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">কিস্তির সংখ্যা (মাস)</label><input id="ln-emi" type="number" class="neo-input" value="10" /></div>' +
            '<div><label class="field-lbl">প্রদানের মাধ্যম</label><select id="ln-acc" class="neo-select"><option value="cash">নগদ</option><option value="bkash">বিকাশ</option><option value="bank">ব্যাংক</option></select></div>' +
          '</div>' +
          '<div id="ln-emi-preview" class="neo-inset" style="margin-top:10px;font-weight:700;"></div>' +
          '<button id="btn-ln-save" class="btn btn-coral" style="width:100%;margin-top:14px;">ঋণ অনুমোদন ও বিতরণ করুন</button>',
          function() {
            function updPrev() {
              var p = Number(document.getElementById('ln-prin').value || 0);
              var r = Number(document.getElementById('ln-rate').value || 0);
              var n = Math.max(1, Number(document.getElementById('ln-emi').value || 1));
              var tot = Math.round(p * (1 + r / 100));
              document.getElementById('ln-emi-preview').innerHTML =
                'মোট ফেরত: ' + FS.taka(tot) + ' • প্রতি কিস্তি (EMI): <span style="color:var(--accent);">' + FS.taka(Math.round(tot / n)) + '</span>';
            }
            ['ln-prin', 'ln-rate', 'ln-emi'].forEach(function(id) { document.getElementById(id).oninput = updPrev; });
            updPrev();

            document.getElementById('btn-ln-save').onclick = async function() {
              var prin = Number(document.getElementById('ln-prin').value || 0);
              if (prin <= 0) return FS.UI.toast('সঠিক ঋণের অঙ্ক দিন');
              var mid = document.getElementById('ln-mem').value;
              var acc = document.getElementById('ln-acc').value;
              await FS.Sync.enqueue(FS.App.activeSomityId, 'loan_create', {
                member_id: mid, principal: prin,
                profit_rate: Number(document.getElementById('ln-rate').value || 0),
                emi_count: Math.max(1, Number(document.getElementById('ln-emi').value || 10)),
                due_day: Number((state.settings || {}).due_day || 10)
              });
              await FS.Sync.enqueue(FS.App.activeSomityId, 'ledger_add', {
                member_id: mid, type: 'loan_disburse', amount: prin, account_type: acc,
                period: FS.curPeriod(), note: 'ঋণ বিতরণ'
              });
              FS.UI.closeModal();
              FS.UI.toast('ঋণ বিতরণ ও লেজার আপডেট সম্পন্ন ✓');
              FS.App.refreshActive(false);
            };
          }
        );
      };
    }

    slot.querySelectorAll('[data-repay]').forEach(function(b) {
      b.onclick = function() {
        var lid = b.getAttribute('data-repay');
        var mid = b.getAttribute('data-rmid');
        var defAmt = Number(b.getAttribute('data-emi') || 0);
        FS.UI.openModal('ঋণের কিস্তি (EMI) আদায়',
          '<label class="field-lbl">আদায়কৃত টাকা (৳)</label><input id="rp-amt" type="number" class="neo-input" value="' + defAmt + '" />' +
          '<label class="field-lbl">মাধ্যম</label><select id="rp-acc" class="neo-select"><option value="cash">নগদ</option><option value="bkash">বিকাশ</option><option value="nagad">নগদ অ্যাপ</option><option value="bank">ব্যাংক</option></select>' +
          '<button id="btn-rp-ok" class="btn btn-green" style="width:100%;margin-top:14px;">কিস্তি জমা দিন</button>',
          function() {
            document.getElementById('btn-rp-ok').onclick = async function() {
              var amt = Number(document.getElementById('rp-amt').value || 0);
              if (amt <= 0) return FS.UI.toast('সঠিক অঙ্ক দিন');
              await FS.Sync.enqueue(FS.App.activeSomityId, 'loan_repay', { loan_id: lid, amount: amt });
              await FS.Sync.enqueue(FS.App.activeSomityId, 'ledger_add', {
                member_id: mid, type: 'loan_repay', amount: amt, account_type: document.getElementById('rp-acc').value,
                period: FS.curPeriod(), note: 'ঋণের কিস্তি (' + lid + ')'
              });
              FS.UI.closeModal();
              FS.UI.toast('ঋণের কিস্তি আদায় সম্পন্ন ✓');
              FS.App.refreshActive(false);
            };
          }
        );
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

  /* ==================== 7. YEAR-END DIVIDEND DISTRIBUTOR & AUDIT LOG ==================== */
  function renderDividendAndAudit(slot, state, isAdmin) {
    var c = FS.LedgerCalc.compute(state);
    var totalShares = c.activeMembers.reduce(function(acc, m) { return acc + Math.max(1, Number(m.shares || 1)); }, 0) || 1;
    var suggestedPerShare = Math.max(0, Math.floor(c.netProfit / totalShares));
    var logs = (state.audit || []).slice().reverse().slice(0, 35);

    slot.innerHTML =
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">বছর শেষে শেয়ার লভ্যাংশ বণ্টন</h3>' +
        '<div class="neo-inset" style="margin-bottom:10px;">' +
          '<div class="row-between"><span>বণ্টনযোগ্য নিট মুনাফা</span><strong>' + FS.taka(c.netProfit) + '</strong></div>' +
          '<div class="row-between" style="margin-top:4px;"><span>মোট সক্রিয় শেয়ার</span><strong>' + FS.toBn(totalShares) + ' টি</strong></div>' +
          '<div class="row-between" style="margin-top:4px;"><span>প্রতি শেয়ারে সম্ভাব্য লভ্যাংশ</span><strong style="color:var(--accent-green);">' + FS.taka(suggestedPerShare) + '</strong></div>' +
        '</div>' +
        (isAdmin
          ? '<div class="row-gap">' +
              '<input id="div-per-share" type="number" class="neo-input" style="flex:1;" value="' + suggestedPerShare + '" placeholder="প্রতি শেয়ারে ৳" />' +
              '<button id="btn-div-run" class="btn btn-gold">সব সদস্যকে বণ্টন করুন</button>' +
            '</div>'
          : '') +
      '</div>' +
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">অডিট ও সুরক্ষা লগ (' + FS.toBn(logs.length) + ')</h3>' +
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
        FS.UI.toast('সকল সক্রিয় সদস্যের অ্যাকাউন্টে শেয়ার অনুযায়ী লভ্যাংশ যোগ হয়েছে ✓');
        FS.App.refreshActive(false);
      };
    }
  }
})(window);


/* === MODULE: modules/chat/index.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  var activeChannel = 'general';
  var replyTarget = null; // { msg_id, sender_name, text }
  var searchText = '';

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

  function parsePoll(raw) {
    if (!raw) return null;
    try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return null; }
  }

  FS.Chat = {
    setChannel: function(ch) {
      activeChannel = ch || 'general';
      replyTarget = null;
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

    render: function(container, state) {
      var session = FS.Auth.getSession();
      var uid = session && session.user ? session.user.user_id : '';
      var isAdmin = ['owner', 'admin'].indexOf(state.role) !== -1;
      var isCommittee = ['owner', 'admin', 'cashier'].indexOf(state.role) !== -1;
      var activeMemsCount = (state.members || []).filter(function(m) { return m.status === 'active'; }).length || 1;

      if (activeChannel === 'admin_room' && !isCommittee) activeChannel = 'general';

      // Mark chat seen whenever user is viewing the Chat tab
      FS.Chat.markSeen(uid, FS.App.activeSomityId, state);
      if (FS.App && typeof FS.App.updateUnreadBadge === 'function') FS.App.updateUnreadBadge();

      var allMsgs = (state.chat || []).slice().sort(function(a, b) {
        return Number(a.created_at || 0) - Number(b.created_at || 0);
      });
      var msgMap = {};
      allMsgs.forEach(function(m) { msgMap[m.msg_id] = m; });

      var filtered = allMsgs.filter(function(m) {
        if (activeChannel === 'polls') {
          if (!m.poll_json) return false;
        } else {
          if (m.channel !== activeChannel) return false;
        }
        if (searchText) {
          var q = searchText.toLowerCase();
          return String(m.text || '').toLowerCase().indexOf(q) !== -1 ||
                 String(m.sender_name || '').toLowerCase().indexOf(q) !== -1;
        }
        return true;
      });

      var pinnedInChannel = filtered.filter(function(m) { return m.is_pinned === 'yes'; }).slice(-1)[0];
      var canWrite = activeChannel === 'general' ||
                     (activeChannel === 'announcements' && isAdmin) ||
                     (activeChannel === 'admin_room' && isCommittee);

      var tabs = [
        ['general', 'গ্রুপ চ্যাট'],
        ['announcements', 'নোটিশ বোর্ড'],
        ['polls', 'পোল / ভোট']
      ];
      if (isCommittee) tabs.push(['admin_room', 'কমিটি রুম']);

      var soundOn = FS.getChatSound();

      var listHtml = filtered.length ? filtered.map(function(m) {
        var mine = m.sender_id === uid;
        var isNotice = m.channel === 'announcements';
        var isReceiptCard = String(m.text || '').indexOf('[রসিদ]') === 0;
        var poll = parsePoll(m.poll_json);

        var replyHtml = '';
        if (m.reply_to && msgMap[m.reply_to]) {
          var orig = msgMap[m.reply_to];
          replyHtml = '<div class="chat-reply-quote">' +
            '<strong>' + FS.esc(orig.sender_name) + '</strong>: ' +
            FS.esc(String(orig.text || '').slice(0, 90)) +
          '</div>';
        }

        var pollHtml = '';
        if (poll && Array.isArray(poll.options)) {
          var votes = poll.votes || {};
          var totalVotes = Object.keys(votes).length;
          var myVoteIdx = votes.hasOwnProperty(uid) ? Number(votes[uid]) : -1;
          pollHtml = '<div style="margin-top:8px;">' +
            poll.options.map(function(opt, idx) {
              var cnt = Object.keys(votes).filter(function(u) { return Number(votes[u]) === idx; }).length;
              var pct = totalVotes > 0 ? Math.round((cnt / totalVotes) * 100) : 0;
              var votedMe = myVoteIdx === idx;
              return '<button type="button" class="poll-opt-btn ' + (votedMe ? 'voted' : '') + '" data-vote-msg="' + FS.esc(m.msg_id) + '" data-vote-opt="' + idx + '">' +
                '<span class="poll-opt-fill" style="width:' + pct + '%;"></span>' +
                '<span class="poll-opt-inner">' +
                  '<span>' + (votedMe ? '✓ ' : '') + FS.esc(opt) + '</span>' +
                  '<span>' + FS.toBn(cnt) + ' (' + FS.toBn(pct) + '%)</span>' +
                '</span>' +
              '</button>';
            }).join('') +
            '<div class="muted" style="margin-top:6px;text-align:right;">মোট ভোট: ' + FS.toBn(totalVotes) + ' / ' + FS.toBn(activeMemsCount) + ' জন সদস্য</div>' +
          '</div>';
        }

        var bodyHtml = isReceiptCard
          ? '<div class="chat-receipt-card">' +
              '<div style="font-weight:700;color:#059669;margin-bottom:3px;">' + FSIcons.svg('receipt', 14) + ' শেয়ারকৃত ডিজিটাল রসিদ</div>' +
              '<div>' + FS.esc(String(m.text || '').replace('[রসিদ]', '').trim()) + '</div>' +
            '</div>'
          : '<div style="white-space:pre-wrap;word-break:break-word;">' + FS.esc(m.text) + '</div>';

        return '<div class="chat-bubble ' + (mine ? 'mine' : '') + (isNotice ? ' notice' : '') + '">' +
          '<div class="chat-meta row-between">' +
            '<span>' + FS.esc(m.sender_name) + (m.is_pinned === 'yes' ? ' • পিন্ড' : '') + '</span>' +
            '<span>' + formatTimeBn(m.created_at) + '</span>' +
          '</div>' +
          replyHtml +
          bodyHtml +
          pollHtml +
          '<div class="chat-bubble-actions">' +
            (canWrite ? '<button type="button" class="chat-act-link" data-reply-id="' + FS.esc(m.msg_id) + '">রিপ্লাই</button>' : '') +
            (isAdmin ? '<button type="button" class="chat-act-link" data-pin-id="' + FS.esc(m.msg_id) + '" data-pin-next="' + (m.is_pinned === 'yes' ? '0' : '1') + '">' + (m.is_pinned === 'yes' ? 'আনপিন' : 'পিন করুন') + '</button>' : '') +
          '</div>' +
        '</div>';
      }).join('') : '<div class="muted-center">এই চ্যানেলে এখনো কোনো বার্তা নেই। প্রথম বার্তা পাঠিয়ে আলোচনা শুরু করুন!</div>';

      var pinnedStripHtml = pinnedInChannel ? (
        '<div class="chat-pinned-strip">' +
          '<div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
            '<strong style="color:var(--accent);">পিন্ড: </strong>' + FS.esc(String(pinnedInChannel.text || '').slice(0, 95)) +
          '</div>' +
          '<span class="badge badge-coral">নোটিশ</span>' +
        '</div>'
      ) : '';

      var replyBarHtml = replyTarget ? (
        '<div class="chat-reply-bar">' +
          '<div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
            '<strong>' + FS.esc(replyTarget.sender_name) + '</strong>-এর উত্তরে: ' + FS.esc(String(replyTarget.text || '').slice(0, 55)) +
          '</div>' +
          '<button type="button" id="btn-cancel-reply" class="btn btn-sm" style="padding:3px 9px;">✕</button>' +
        '</div>'
      ) : '';

      var composerHtml = '';
      if (activeChannel === 'polls') {
        composerHtml = isAdmin
          ? '<button id="btn-new-poll" class="btn btn-coral" style="width:100%;margin-top:12px;">' + FSIcons.svg('poll', 16) + ' নতুন পোল / ভোট তৈরি করুন</button>'
          : '<div class="neo-inset muted-center" style="margin-top:10px;">নতুন ভোট শুধু প্রতিষ্ঠাতা বা এডমিন চালু করতে পারবেন। উপরের যেকোনো অপশনে ট্যাপ করে ভোট দিন।</div>';
      } else if (canWrite) {
        composerHtml = replyBarHtml +
          '<div class="chat-composer">' +
            (activeChannel === 'general'
              ? '<button type="button" id="btn-share-rcpt-pick" class="btn btn-icon" title="রসিদ শেয়ার করুন">' + FSIcons.svg('receipt', 18) + '</button>'
              : '') +
            '<input id="chat-input" class="neo-input" placeholder="' +
              (activeChannel === 'announcements' ? 'অফিশিয়াল নোটিশ লিখুন (অটো-পিন হবে)...' :
               activeChannel === 'admin_room' ? 'শুধু কমিটির জন্য গোপন বার্তা...' : 'সমিতি গ্রুপে বার্তা লিখুন...') +
            '" />' +
            '<button type="button" id="btn-chat-send" class="btn btn-coral">' + FSIcons.svg('send', 16) + '</button>' +
          '</div>';
      } else {
        composerHtml = '<div class="neo-inset muted-center" style="margin-top:10px;">অফিশিয়াল নোটিশ বোর্ডে শুধু প্রতিষ্ঠাতা ও এডমিন পোস্ট করতে পারবেন।</div>';
      }

      container.innerHTML =
        '<div class="seg-tabs">' +
          tabs.map(function(t) {
            return '<button class="seg-tab ' + (activeChannel === t[0] ? 'active' : '') + '" data-ch="' + t[0] + '">' + t[1] + '</button>';
          }).join('') +
        '</div>' +
        '<div class="row-between" style="margin-bottom:10px;gap:8px;">' +
          '<input id="chat-search" class="neo-input" value="' + FS.esc(searchText) + '" placeholder="বার্তা বা প্রেরকের নাম খুঁজুন..." style="padding:8px 12px;font-size:12.5px;" />' +
          '<button id="btn-chat-sound" class="btn btn-sm" style="white-space:nowrap;">' +
            FSIcons.svg('bell', 14) + ' ' + (soundOn ? 'সাউন্ড অন' : 'মিউট') +
          '</button>' +
        '</div>' +
        '<div class="neo-card" style="padding:13px;">' +
          pinnedStripHtml +
          '<div class="chat-list" id="chat-scroll">' + listHtml + '</div>' +
          composerHtml +
        '</div>';

      var scrollEl = document.getElementById('chat-scroll');
      if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight;

      // Bindings
      container.querySelectorAll('[data-ch]').forEach(function(b) {
        b.onclick = function() {
          activeChannel = b.getAttribute('data-ch');
          replyTarget = null;
          FS.Chat.render(container, state);
        };
      });

      document.getElementById('chat-search').oninput = function(e) {
        searchText = e.target.value;
        FS.Chat.render(container, state);
      };

      document.getElementById('btn-chat-sound').onclick = function() {
        var next = !FS.getChatSound();
        FS.setChatSound(next);
        if (next) FS.playChime();
        FS.UI.toast(next ? 'চ্যাট নোটিফিকেশন সাউন্ড চালু' : 'চ্যাট সাউন্ড মিউট করা হয়েছে');
        FS.Chat.render(container, state);
      };

      if (document.getElementById('btn-cancel-reply')) {
        document.getElementById('btn-cancel-reply').onclick = function() {
          replyTarget = null;
          FS.Chat.render(container, state);
        };
      }

      container.querySelectorAll('[data-reply-id]').forEach(function(btn) {
        btn.onclick = function() {
          var m = msgMap[btn.getAttribute('data-reply-id')];
          if (!m) return;
          replyTarget = { msg_id: m.msg_id, sender_name: m.sender_name, text: m.text };
          FS.Chat.render(container, state);
          var inp = document.getElementById('chat-input');
          if (inp) inp.focus();
        };
      });

      container.querySelectorAll('[data-pin-id]').forEach(function(btn) {
        btn.onclick = async function() {
          var mid = btn.getAttribute('data-pin-id');
          var nextPin = btn.getAttribute('data-pin-next') === '1';
          await FS.Sync.enqueue(FS.App.activeSomityId, 'chat_pin', { msg_id: mid, is_pinned: nextPin });
          FS.UI.toast(nextPin ? 'বার্তা পিন করা হয়েছে ✓' : 'পিন সরানো হয়েছে');
          FS.App.refreshActive(false);
        };
      });

      container.querySelectorAll('[data-vote-msg]').forEach(function(btn) {
        btn.onclick = async function() {
          await FS.Sync.enqueue(FS.App.activeSomityId, 'poll_vote', {
            msg_id: btn.getAttribute('data-vote-msg'),
            option_index: Number(btn.getAttribute('data-vote-opt'))
          });
          FS.UI.toast('আপনার ভোট গৃহীত হয়েছে ✓');
          FS.App.refreshActive(false);
        };
      });

      var sendBtn = document.getElementById('btn-chat-send');
      var chatInput = document.getElementById('chat-input');
      async function doSend() {
        if (!chatInput) return;
        var txt = chatInput.value.trim();
        if (!txt) return;
        chatInput.value = '';
        var rId = replyTarget ? replyTarget.msg_id : '';
        replyTarget = null;
        await FS.Sync.enqueue(FS.App.activeSomityId, 'chat_send', {
          channel: activeChannel,
          text: txt,
          reply_to: rId,
          is_pinned: activeChannel === 'announcements'
        });
        FS.App.refreshActive(false);
      }
      if (sendBtn) sendBtn.onclick = doSend;
      if (chatInput) {
        chatInput.onkeydown = function(e) {
          if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); }
        };
      }

      if (document.getElementById('btn-share-rcpt-pick')) {
        document.getElementById('btn-share-rcpt-pick').onclick = function() {
          openShareReceiptPicker(state);
        };
      }

      if (document.getElementById('btn-new-poll')) {
        document.getElementById('btn-new-poll').onclick = openCreatePollModal;
      }
    }
  };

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
            var txt = '[রসিদ] ' + m.name + ' (#' + m.member_no + ') • ' + (FS.TX_TYPE_LABELS[tx.type] || tx.type) + ': ' + FS.taka(tx.amount) + ' (' + (FS.WALLET_LABELS[tx.account_type] || tx.account_type) + ') • নং: ' + tx.tx_id;
            await FS.Sync.enqueue(FS.App.activeSomityId, 'chat_send', { channel: 'general', text: txt });
            FS.UI.closeModal();
            FS.UI.toast('রসিদ চ্যাটে শেয়ার হয়েছে ✓');
            FS.App.refreshActive(false);
          };
        });
      }
    );
  }

  function openCreatePollModal() {
    FS.UI.openModal('নতুন পোল / ভোট তৈরি করুন',
      '<label class="field-lbl">ভোটের বিষয় / প্রস্তাবনা *</label>' +
      '<input id="pl-q" class="neo-input" placeholder="যেমন: আগামী মাস থেকে কিস্তি ১,০০০ টাকা করা হোক?" />' +
      '<label class="field-lbl">অপশন ১ *</label><input id="pl-o1" class="neo-input" value="হ্যাঁ, একমত" />' +
      '<label class="field-lbl">অপশন ২ *</label><input id="pl-o2" class="neo-input" value="না, আগেরটাই থাকুক" />' +
      '<label class="field-lbl">অপশন ৩ (ঐচ্ছিক)</label><input id="pl-o3" class="neo-input" placeholder="যেমন: মিটিংয়ে আলোচনা করে ঠিক করা হোক" />' +
      '<label class="field-lbl">অপশন ৪ (ঐচ্ছিক)</label><input id="pl-o4" class="neo-input" placeholder="ঐচ্ছিক অপশন" />' +
      '<button id="btn-pl-save" class="btn btn-coral" style="width:100%;margin-top:14px;">ভোট চালু করুন</button>',
      function() {
        document.getElementById('btn-pl-save').onclick = async function() {
          var q = document.getElementById('pl-q').value.trim();
          if (q.length < 3) return FS.UI.toast('ভোটের বিষয় লিখুন');
          var opts = ['pl-o1', 'pl-o2', 'pl-o3', 'pl-o4'].map(function(id) {
            return document.getElementById(id).value.trim();
          }).filter(Boolean);
          if (opts.length < 2) return FS.UI.toast('কমপক্ষে ২টি অপশন দিন');
          await FS.Sync.enqueue(FS.App.activeSomityId, 'chat_send', {
            channel: 'general',
            text: 'ভোট: ' + q,
            poll: { options: opts, votes: {} },
            is_pinned: true
          });
          FS.UI.closeModal();
          FS.UI.toast('নতুন ভোট চালু হয়েছে ✓');
          FS.App.refreshActive(false);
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
        '<div style="text-align:center;"><canvas id="rcpt-canvas" class="receipt-preview-canvas" width="540" height="650"></canvas></div>' +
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
          var grad = ctx.createLinearGradient(0, 0, 540, 650);
          grad.addColorStop(0, '#F8FBFE');
          grad.addColorStop(1, '#E6EDF5');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 540, 650);

          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 4;
          ctx.strokeRect(18, 18, 504, 614);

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
          ctx.font = 'bold 28px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('মোট টাকা: ' + FS.taka(tx.amount), 270, 488);

          // Dynamic Official Seal & Admin Signature
          var sealImg = await loadImg(st.seal_data_url);
          if (sealImg) {
            ctx.drawImage(sealImg, 54, 526, 78, 78);
          } else {
            ctx.strokeStyle = '#94A3B8';
            ctx.beginPath(); ctx.arc(92, 565, 34, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = '#64748B'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('অফিশিয়াল', 92, 562); ctx.fillText('সিল', 92, 577);
          }

          var sigImg = await loadImg(st.signature_data_url);
          if (sigImg) {
            ctx.drawImage(sigImg, 355, 530, 128, 48);
          }
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(340, 586); ctx.lineTo(495, 586); ctx.stroke();
          ctx.fillStyle = '#475569';
          ctx.font = '13px sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText('আদায়কারী: ' + (tx.collected_by || 'এডমিন'), 495, 606);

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
          (isOwner
            ? '<label class="field-lbl" style="margin-top:14px;">ফোন থেকে JSON ব্যাকআপ রিস্টোর (Owner Only)</label>' +
              '<input id="inp-bk-restore" type="file" accept=".json,application/json" class="neo-input" />'
            : '') +
        '</div>' +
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

      var inp = document.getElementById('inp-bk-restore');
      if (inp) {
        inp.onchange = function(e) {
          var f = e.target.files && e.target.files[0];
          if (!f) return;
          var rd = new FileReader();
          rd.onload = async function(ev) {
            try {
              var parsed = JSON.parse(ev.target.result);
              var res = await FS.Api.call('backup_restore', { somity_id: somityId, snapshot_json: parsed });
              FS.UI.toast(res.ok ? res.message : (res.error || 'রিস্টোর ব্যর্থ'));
              if (res.ok) FS.App.refreshActive(true);
            } catch (err) {
              FS.UI.toast('ভুল JSON ব্যাকআপ ফাইল');
            }
          };
          rd.readAsText(f);
        };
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
})(window);


/* === MODULE: entries/runtime.entry.js === */
(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  FS.App = {
    activeSomityId: null,
    activeTab: 'home',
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
      FS.App.route();
    },

    route: function() {
      var session = FS.Auth.getSession();
      var vAuth = document.getElementById('view-auth');
      var vLn = document.getElementById('view-launcher');
      var vWs = document.getElementById('view-workspace');

      if (!session || !session.user) {
        FS.App.stopChatPoll();
        vAuth.classList.remove('hidden');
        vLn.classList.add('hidden');
        vWs.classList.add('hidden');
        FS.Launcher.renderAuth();
        return;
      }
      if (!FS.App.activeSomityId) {
        FS.App.stopChatPoll();
        vAuth.classList.add('hidden');
        vLn.classList.remove('hidden');
        vWs.classList.add('hidden');
        FS.Launcher.renderLauncher();
        return;
      }
      vAuth.classList.add('hidden');
      vLn.classList.add('hidden');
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

    startChatPoll: function() {
      FS.App.stopChatPoll();
      FS.App.chatPollTimer = setInterval(function() {
        if (!document.hidden && FS.App.activeSomityId && FS.App.activeTab === 'chat') {
          FS.App.refreshActive(false, true);
        }
      }, 6500);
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

