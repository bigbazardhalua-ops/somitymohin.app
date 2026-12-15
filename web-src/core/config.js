(function(global) {
  'use strict';
  var BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  var FS = global.FS = global.FS || {};

  FS.APP_VERSION = '2.1.8';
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

  FS.safeJson = function(raw, fallback) {
    if (raw === null || raw === undefined || raw === '') return fallback;
    if (typeof raw === 'object') return raw;
    try {
      var parsed = JSON.parse(String(raw));
      return parsed === null || parsed === undefined ? fallback : parsed;
    } catch (e) {
      return fallback;
    }
  };

  FS.formatLastActiveBn = function(ts) {
    var t = Number(ts || 0);
    if (!t || t <= 0) return { online: false, label: 'এখনো লগইন করেনি' };
    var diffMs = Math.max(0, Date.now() - t);
    var mins = Math.floor(diffMs / 60000);
    if (mins < 5) return { online: true, label: 'অনলাইন' };
    if (mins < 60) return { online: false, label: FS.toBn(mins) + ' মিনিট আগে' };
    var hrs = Math.floor(mins / 60);
    if (hrs < 24) return { online: false, label: FS.toBn(hrs) + ' ঘণ্টা আগে' };
    var days = Math.floor(hrs / 24);
    if (days < 30) return { online: false, label: FS.toBn(days) + ' দিন আগে' };
    var mos = Math.floor(days / 30);
    if (mos < 12) return { online: false, label: FS.toBn(mos) + ' মাস আগে' };
    var yrs = Math.floor(mos / 12);
    return { online: false, label: FS.toBn(yrs) + ' বছর আগে' };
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

  FS.setTheme = function(mode, skipCloudSync) {
    var m = mode === 'dark-glass' ? 'dark-glass' : 'neoglass-light';
    localStorage.setItem('fs_v1::global::theme', m);
    if (document.body && document.body.classList) document.body.classList.toggle('theme-dark-glass', m === 'dark-glass');
    var meta = document.querySelector ? document.querySelector('meta[name="theme-color"]') : null;
    if (meta) meta.setAttribute('content', m === 'dark-glass' ? '#0B1220' : '#EAEFF5');
    if (global.FriendsBridge && typeof global.FriendsBridge.setStatusBarDark === 'function') {
      global.FriendsBridge.setStatusBarDark(m === 'dark-glass');
    }
    if (!skipCloudSync && FS.Auth && typeof FS.Auth.syncCloudPrefs === 'function') {
      FS.Auth.syncCloudPrefs({ theme: m });
    }
  };

  FS.getUiMode = function() {
    return localStorage.getItem('fs_v1::global::ui_mode') || 'simple';
  };

  FS.setUiMode = function(mode, skipCloudSync) {
    var m = mode === 'pro' ? 'pro' : 'simple';
    localStorage.setItem('fs_v1::global::ui_mode', m);
    if (!skipCloudSync && FS.Auth && typeof FS.Auth.syncCloudPrefs === 'function') {
      FS.Auth.syncCloudPrefs({ ui_mode: m });
    }
  };

  FS.getWorkspaceView = function() {
    return localStorage.getItem('fs_v1::global::ws_view') === 'member' ? 'member' : 'admin';
  };

  FS.setWorkspaceView = function(view, skipCloudSync) {
    var v = view === 'member' ? 'member' : 'admin';
    localStorage.setItem('fs_v1::global::ws_view', v);
    if (!skipCloudSync && FS.Auth && typeof FS.Auth.syncCloudPrefs === 'function') {
      FS.Auth.syncCloudPrefs({ ws_view: v });
    }
  };

  FS.isMemberViewActive = function(state) {
    if (!state || state.role === 'member') return true;
    return FS.getWorkspaceView() === 'member';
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
    invest_loss: 'বিনিয়োগ / সম্পদ ক্ষতি',
    dividend_reinvest: 'লভ্যাংশ → মূলধনে যোগ',
    dividend_cash: 'লভ্যাংশ নগদ উত্তোলন',
    welfare_in: 'কল্যাণ তহবিল জমা',
    welfare_out: 'কল্যাণ তহবিল সাহায্য'
  };
  FS.INCOME_SECTORS = ['ব্যাংক সুদ', 'ভাড়া আয়', 'সেবা / ফি আয়', 'ব্যবসায়িক আয়', 'ভর্তি ফি / অনুদান', 'অন্যান্য আয়'];
  FS.getChatSound = function() {
    return localStorage.getItem('fs_v1::global::chat_sound') !== 'off';
  };
  FS.setChatSound = function(enabled, skipCloudSync) {
    localStorage.setItem('fs_v1::global::chat_sound', enabled ? 'on' : 'off');
    if (!skipCloudSync && FS.Auth && typeof FS.Auth.syncCloudPrefs === 'function') {
      FS.Auth.syncCloudPrefs({ chat_sound: !!enabled });
    }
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
