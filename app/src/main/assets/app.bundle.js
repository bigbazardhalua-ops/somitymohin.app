/* Friends Somity v2.1.8 PRODUCTION (Stripped) */
"use strict";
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
getAllPendingCount: function(uid) {
var s = FS.Auth ? FS.Auth.getSession() : null;
var targetUid = uid || (s && s.user ? s.user.user_id : '');
if (!targetUid) return 0;
var list = (s && Array.isArray(s.somities)) ? s.somities : [];
var total = 0;
list.forEach(function(item) {
if (item && item.somity_id) total += (FS.Store.getQueue(targetUid, item.somity_id) || []).length;
});
return total;
},
flushAllPending: async function(uid) {
var s = FS.Auth ? FS.Auth.getSession() : null;
var targetUid = uid || (s && s.user ? s.user.user_id : '');
if (!targetUid) return { ok: true, remaining: 0, flushed: 0 };
var list = (s && Array.isArray(s.somities)) ? s.somities : [];
var flushed = 0;
var remaining = 0;
for (var i = 0; i < list.length; i++) {
var sid = list[i] && list[i].somity_id;
if (!sid) continue;
var q = FS.Store.getQueue(targetUid, sid) || [];
if (!q.length) continue;
try {
var pushRes = await FS.Api.call('sync_push', { somity_id: sid, ops: q });
if (pushRes && pushRes.ok) {
var applied = pushRes.applied_uuids || [];
var left = q.filter(function(op) { return applied.indexOf(op.client_uuid) === -1; });
flushed += (q.length - left.length);
FS.Store.saveQueue(targetUid, sid, left);
remaining += left.length;
} else {
remaining += q.length;
}
} catch (e) {
remaining += q.length;
}
}
if (FS.App && typeof FS.App.updateSyncIndicator === 'function') FS.App.updateSyncIndicator();
return { ok: remaining === 0, remaining: remaining, flushed: flushed };
},
hydrateFreshLoginSomities: async function() {
var s = FS.Auth ? FS.Auth.getSession() : null;
if (!s || !s.user || !Array.isArray(s.somities) || !s.somities.length) return;
var uid = s.user.user_id;
for (var i = 0; i < s.somities.length && i < 5; i++) {
var sid = s.somities[i] && s.somities[i].somity_id;
if (!sid) continue;
var cur = FS.Store.getSomityState(uid, sid);
if (!cur || !Number(cur.last_sync_ts || 0)) {
try { await FS.Sync.flushAndPull(sid, true); } catch (e) {}
}
}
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
enqueueBatch: async function(somityId, opsList) {
var s = FS.Auth.getSession();
if (!s || !s.user) return { ok: false, error: 'লগইন নেই' };
if (!Array.isArray(opsList) || !opsList.length) return { ok: false, error: 'কোনো আইটেম নির্বাচিত নেই' };
var uid = s.user.user_id;
var q = FS.Store.getQueue(uid, somityId);
var baseTs = Date.now();
opsList.forEach(function(item, idx) {
q.push({
client_uuid: FS.uuid('BOP') + '_' + idx,
kind: item.kind,
payload: item.payload,
queued_at: baseTs + idx
});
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
since_ts: fullPull ? 0 : (cur.last_sync_ts || 0),
restore_epoch: Number((cur.settings && cur.settings.restore_epoch) || 0)
});
if (!pullRes.ok) return pullRes;
if (pullRes.app_config || Array.isArray(pullRes.pending_invites)) {
if (pullRes.app_config) s.app_config = pullRes.app_config;
if (Array.isArray(pullRes.pending_invites)) s.pending_invites = pullRes.pending_invites;
FS.Auth.saveSession(s);
if (FS.Updater && pullRes.app_config && pullRes.app_config.apk_update) FS.Updater.checkAndEnforce(pullRes.app_config.apk_update);
}
var next = {
role: pullRes.role || cur.role,
my_perms: pullRes.my_perms || cur.my_perms || FS.getDefaultRolePerms(pullRes.role || cur.role),
settings: pullRes.settings || cur.settings,
somity_meta: pullRes.somity_meta || cur.somity_meta || {},
policies: pullRes.policies && pullRes.policies.length ? pullRes.policies : cur.policies,
policy_acks: pullRes.policy_acks || cur.policy_acks,
accounts_summary: pullRes.accounts_summary || cur.accounts_summary || [],
loan_summary: pullRes.loan_summary || cur.loan_summary || null,
public_period_stats: pullRes.public_period_stats || cur.public_period_stats || null,
members: pullRes.is_delta ? mergeById(cur.members, pullRes.members, 'member_id') : (pullRes.members || []),
ledger: pullRes.is_delta ? mergeById(cur.ledger, pullRes.ledger, 'tx_id') : (pullRes.ledger || []),
loans: pullRes.is_delta ? mergeById(cur.loans, pullRes.loans, 'loan_id') : (pullRes.loans || []),
schemes: pullRes.is_delta ? mergeById(cur.schemes, pullRes.schemes, 'item_id') : (pullRes.schemes || []),
chat: mergeChatMessages(cur.chat || [], pullRes.chat || [], pullRes.is_delta),
audit: pullRes.is_delta ? mergeById(cur.audit, pullRes.audit, 'audit_id') : (pullRes.audit || []),
payment_channels: pullRes.payment_channels || cur.payment_channels || [],
payment_requests: pullRes.payment_requests || cur.payment_requests || [],
bank_requests: pullRes.bank_requests || cur.bank_requests || [],
loan_requests: pullRes.loan_requests || cur.loan_requests || [],
bank_accounts: pullRes.bank_accounts || cur.bank_accounts || [],
bank_txns: pullRes.bank_txns || cur.bank_txns || [],
assets: pullRes.assets || cur.assets || [],
governance: pullRes.governance || cur.governance || [],
join_requests: pullRes.join_requests || [],
last_sync_ts: pullRes.server_ts || Date.now(),
last_chat_sync_ts: pullRes.server_ts || Date.now()
};
FS.Store.saveSomityState(uid, somityId, next);
if (next.role === 'owner' || FS.Auth.isAppAdmin()) FS.Sync.autoLocalSnapshotDaily(uid, somityId, next);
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
if (st.role !== 'owner' && !FS.Auth.isAppAdmin()) return;
var d = new Date();
var slotKey = d.toISOString().slice(0, 10) + '_h' + String(Math.floor(d.getHours() / 6) * 6);
var lastSlot = FS.Store.getTenant(s.user.user_id, somityId, 'last_auto_backup_slot', '');
if (lastSlot === slotKey) return;
var res = await FS.Api.call('backup_create', { somity_id: somityId });
if (res && res.ok) {
FS.Store.setTenant(s.user.user_id, somityId, 'last_auto_backup_slot', slotKey);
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
walletOptionsHtml: function(selected, order) {
var sel = String(selected || 'cash');
var keys = Array.isArray(order) && order.length ? order : ['cash', 'bkash', 'nagad', 'bank'];
var labels = {
cash: 'নগদ (Cash)',
bkash: 'বিকাশ (bKash)',
nagad: 'নগদ অ্যাপ (Nagad)',
bank: 'ব্যাংক (Bank)'
};
return keys.map(function(k) {
return '<option value="' + k + '"' + (sel === k ? ' selected' : '') + '>' + (labels[k] || k) + '</option>';
}).join('');
},
confirmModal: function(title, message, confirmLabel, onConfirm, isDanger) {
FS.UI.openModal(title || 'নিশ্চিত করুন',
'<div class="neo-inset" style="margin-bottom:14px;font-size:13.5px;line-height:1.55;">' + FS.esc(message || 'আপনি কি নিশ্চিত?') + '</div>' +
'<div class="grid-2">' +
'<button id="fs-cfm-no" class="btn">বাতিল</button>' +
'<button id="fs-cfm-yes" class="btn ' + (isDanger ? 'btn-danger' : 'btn-coral') + '">' + FS.esc(confirmLabel || 'নিশ্চিত করুন') + '</button>' +
'</div>',
function() {
document.getElementById('fs-cfm-no').onclick = FS.UI.closeModal;
document.getElementById('fs-cfm-yes').onclick = async function() {
var b = document.getElementById('fs-cfm-yes');
b.disabled = true;
FS.UI.closeModal();
if (typeof onConfirm === 'function') await onConfirm();
};
}
);
},
loadImage: function(src) {
return new Promise(function(resolve) {
if (!src) return resolve(null);
var img = new Image();
img.onload = function() { resolve(img); };
img.onerror = function() { resolve(null); };
img.src = src;
});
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
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
var unlockedThisSession = false;
var bgTimestamp = 0;
var guardBound = false;
var pendingBioCallback = null;
function lockKey(uid) {
return 'fs_v1::' + (uid || 'anon') + '::global::applock_hash';
}
function bioKey(uid) {
return 'fs_v1::' + (uid || 'anon') + '::global::biometric_lock';
}
global.onAndroidBiometricResult = function(ok, msg) {
var cb = pendingBioCallback;
pendingBioCallback = null;
if (typeof cb === 'function') cb(!!ok, String(msg || ''));
};
FS.AppLock = {
hasPinEnabled: function() {
var s = FS.Auth ? FS.Auth.getSession() : null;
if (!s || !s.user) return false;
return !!localStorage.getItem(lockKey(s.user.user_id));
},
isBiometricSupported: function() {
try {
return !!(global.FriendsBridge && typeof global.FriendsBridge.canUseBiometric === 'function' && global.FriendsBridge.canUseBiometric());
} catch (e) { return false; }
},
isBiometricEnabled: function() {
var s = FS.Auth ? FS.Auth.getSession() : null;
if (!s || !s.user) return false;
return localStorage.getItem(bioKey(s.user.user_id)) === '1';
},
setBiometricEnabled: function(enabled) {
var s = FS.Auth ? FS.Auth.getSession() : null;
if (!s || !s.user) return { ok: false, error: 'লগইন নেই' };
if (enabled) {
if (!FS.AppLock.isBiometricSupported()) {
return { ok: false, error: 'এই ফোনে ফিঙ্গারপ্রিন্ট বা ডিভাইস স্ক্রিন লক সেট করা নেই' };
}
localStorage.setItem(bioKey(s.user.user_id), '1');
} else {
localStorage.removeItem(bioKey(s.user.user_id));
}
unlockedThisSession = true;
return { ok: true };
},
requestBiometricAuth: function(title, subtitle, cb) {
if (!FS.AppLock.isBiometricSupported()) {
if (typeof cb === 'function') cb(false, 'বায়োমেট্রিক সাপোর্ট নেই');
return;
}
pendingBioCallback = cb;
global.FriendsBridge.authenticateBiometric(
title || 'ফ্রেন্ডস সমবায় সমিতি আনলক',
subtitle || 'আপনার ডিভাইসের ফিঙ্গারপ্রিন্ট বা স্ক্রিন লক দিন'
);
},
isEnabled: function() {
return FS.AppLock.hasPinEnabled() || FS.AppLock.isBiometricEnabled();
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
localStorage.removeItem(bioKey(s.user.user_id));
unlockedThisSession = true;
},
disablePinOnly: function() {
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
if (!document.body || typeof document.createElement !== 'function') return;
var s = FS.Auth.getSession();
var hasPin = FS.AppLock.hasPinEnabled();
var hasBio = FS.AppLock.isBiometricEnabled() && FS.AppLock.isBiometricSupported();
if (!hasPin && !hasBio) {
unlockedThisSession = true;
return;
}
var div = document.createElement('div');
div.id = 'fs-applock-overlay';
div.className = 'applock-overlay';
div.innerHTML =
'<div class="neo-card applock-card">' +
'<img src="./icon-192.png" width="58" height="58" style="border-radius:16px;box-shadow:var(--shadow-out-sm);" alt="" />' +
'<h3 style="margin:10px 0 2px;">অ্যাপ লক করা আছে</h3>' +
'<div class="muted" style="margin-bottom:14px;">' + FS.esc(s && s.user ? s.user.name : '') + (hasBio ? ' — ফিঙ্গারপ্রিন্ট বা স্ক্রিন লক দিয়ে আনলক করুন' : ' — ৪-ডিজিট কুইক PIN দিন') + '</div>' +
(hasBio ? '<button id="btn-al-bio" class="btn btn-blue" style="width:100%;margin-bottom:10px;">ফিঙ্গারপ্রিন্ট / ডিভাইস লক আনলক</button>' : '') +
(hasPin
? '<input id="al-pin-input" type="password" inputmode="numeric" maxlength="4" class="neo-input applock-input" placeholder="• • • •" />' +
'<button id="btn-al-unlock" class="btn btn-coral" style="width:100%;margin-top:6px;">PIN দিয়ে আনলক করুন</button>'
: '') +
'<div id="al-err" class="muted" style="color:var(--accent);min-height:18px;margin:6px 0;"></div>' +
'<button id="btn-al-logout" class="btn btn-sm" style="width:100%;margin-top:8px;">সমস্যা হলে লগআউট করুন</button>' +
'</div>';
document.body.appendChild(div);
var inp = document.getElementById('al-pin-input');
var err = document.getElementById('al-err');
function doBio() {
err.textContent = '';
FS.AppLock.requestBiometricAuth('ফ্রেন্ডস সমবায় সমিতি আনলক', s && s.user ? s.user.name : '', function(ok, msg) {
if (ok) {
unlockedThisSession = true;
div.remove();
} else if (msg) {
err.textContent = msg;
}
});
}
if (document.getElementById('btn-al-bio')) {
document.getElementById('btn-al-bio').onclick = doBio;
setTimeout(doBio, 180);
}
if (hasPin && inp) {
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
var alUnBtn = document.getElementById('btn-al-unlock');
if (alUnBtn) alUnBtn.onclick = tryUnlock;
inp.oninput = function() {
if (inp.value.replace(/[^0-9]/g, '').length === 4) tryUnlock();
};
if (!hasBio) setTimeout(function() { if (inp) inp.focus(); }, 60);
}
var alLoBtn = document.getElementById('btn-al-logout');
if (alLoBtn) {
alLoBtn.onclick = async function() {
FS.AppLock.disable();
div.remove();
await FS.Auth.logout(true);
FS.App.activeSomityId = null;
FS.App.route();
};
}
},
initResumeGuard: function() {
if (guardBound) return;
guardBound = true;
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
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
FS._LauncherAuthParts = {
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
'</div>' +
'<div style="text-align:center;margin-top:14px;">' +
'<button id="btn-auth-help" class="btn btn-sm">সাহায্য ও লগইন গাইড</button>' +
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
'<label class="field-lbl">সমিতির ইনভাইট কোড (থাকলে দিন — ঐচ্ছিক)</label>' +
'<input id="rg-invite" class="neo-input" placeholder="যেমন: FS-3680 (না থাকলে খালি রাখুন)" />' +
'<button id="btn-do-reg" class="btn btn-gold" style="width:100%;margin-top:16px;">নতুন অ্যাকাউন্ট খুলুন</button>';
document.getElementById('btn-do-reg').onclick = async function() {
var btn = document.getElementById('btn-do-reg');
btn.disabled = true; btn.textContent = 'তৈরি হচ্ছে...';
var invVal = document.getElementById('rg-invite').value.trim().toUpperCase();
var res = await FS.Auth.register(
document.getElementById('rg-name').value,
document.getElementById('rg-phone').value,
document.getElementById('rg-pin').value,
document.getElementById('rg-rec').value,
invVal
);
btn.disabled = false; btn.textContent = 'নতুন অ্যাকাউন্ট খুলুন';
if (!res.ok) return FS.UI.toast(res.error || 'রেজিস্ট্রেশন ব্যর্থ');
var extra = res.linked_somities ? ' (' + FS.toBn(res.linked_somities) + 'টি সমিতি অটো যুক্ত!)' : '';
if (res.invite_join) {
if (res.invite_join.ok) {
extra += ' • "' + (res.invite_join.somity_name || 'সমিতি') + '"-এ আবেদন পাঠানো হয়েছে ✓';
} else {
extra += ' • কোড মেলেনি (লঞ্চার থেকে পরে দিতে পারবেন)';
}
}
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
if (document.getElementById('btn-auth-help')) {
document.getElementById('btn-auth-help').onclick = FS.Launcher.openLoginHelpModal;
}
showTab('login');
},
openLoginHelpModal: function() {
FS.UI.openModal('লগইন সাহায্য ও নির্দেশিকা',
'<div class="neo-inset" style="margin-bottom:9px;font-size:12.5px;">' +
'<strong>১. অ্যাডমিন অ্যাকাউন্ট তৈরি করে দিলে:</strong>' +
'<div class="muted" style="margin-top:3px;">আপনার মোবাইল নম্বর ও অ্যাডমিনের দেওয়া অস্থায়ী PIN দিয়ে লগইন করুন। প্রথম লগইনেই অ্যাপ আপনাকে নতুন গোপন PIN সেট করতে বলবে।</div>' +
'</div>' +
'<div class="neo-inset" style="margin-bottom:9px;font-size:12.5px;">' +
'<strong>২. PIN ভুলে গেলে কী করবেন?</strong>' +
'<div class="muted" style="margin-top:3px;">"PIN ভুলে গেছি" ট্যাবে গিয়ে আপনার রিকভারি উত্তর অথবা আপনার সমিতির অ্যাডমিনের কাছ থেকে নেওয়া ৬-ডিজিটের রিসেট কোড দিয়ে নতুন PIN সেট করুন।</div>' +
'</div>' +
'<div class="neo-inset" style="font-size:12.5px;">' +
'<strong>৩. নম্বর হারিয়ে গেলে বা লগইন সমস্যায়:</strong>' +
'<div class="muted" style="margin-top:3px;">আপনার সমিতির সভাপতি/ক্যাশিয়ারের সাথে যোগাযোগ করুন। লগইন করার পর অ্যাকাউন্ট মেনু থেকে "নিরাপদ মোবাইল নম্বর পরিবর্তন" আবেদনও করতে পারবেন।</div>' +
'</div>' +
(function() {
var tUrl = (FS.Auth && FS.Auth.getAppConfig && FS.Auth.getAppConfig().tutorial_video_url) || '';
return tUrl ? '<button id="btn-lh-video" class="btn btn-blue" style="width:100%;margin-top:12px;">ভিডিও টিউটোরিয়াল দেখুন (২-৩ মি.) ↗</button>' : '';
})(),
function() {
if (document.getElementById('btn-lh-video')) {
document.getElementById('btn-lh-video').onclick = function() {
var u = FS.Auth.getAppConfig().tutorial_video_url;
if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(u);
else window.open(u, '_blank');
};
}
}
);
},
openOnboardingGuideModal: function() {
var slides = [
{
badge: 'ধাপ ১ / ৩',
title: 'স্বচ্ছ হিসাব ও নিরাপদ প্রাইভেসি',
desc: 'হোম পেজে এক নজরে সমিতির মোট তহবিল, ৪ ওয়ালেট (নগদ, বিকাশ, নগদ অ্যাপ, ব্যাংক), মোট বিনিয়োগ ও নিট মুনাফা দেখুন — আপনার ব্যক্তিগত সঞ্চয় ও ঋণ থাকবে সম্পূর্ণ গোপন ও নিরাপদ।'
},
{
badge: 'ধাপ ২ / ৩',
title: '১-ট্যাপ কিস্তি পেমেন্ট ও ডিজিটাল পাসবই',
desc: 'কিস্তি পাঠিয়ে "আমি কিস্তি পাঠিয়েছি" বাটনে TrxID ও স্ক্রিনশট জমা দিন। অ্যাডমিন অনুমোদন করলেই আপনার ডিজিটাল পাসবই, PDF রসিদ ও পরিশোধিত মাস অটো আপডেট হবে।'
},
{
badge: 'ধাপ ৩ / ৩',
title: 'ঋণ আবেদন, চ্যাট ও ফিঙ্গারপ্রিন্ট লক',
desc: '"হিসাব → আমার ঋণ" থেকে জামিনদারসহ ঋণের আবেদন করুন, নিরাপদ গ্রুপ/ব্যক্তিগত চ্যাট ব্যবহার করুন এবং অ্যাকাউন্ট মেনু থেকে ডিভাইস ফিঙ্গারপ্রিন্ট লক চালু রাখুন।'
}
];
var idx = 0;
function paintSlide() {
var sl = slides[idx];
var box = document.getElementById('ob-slide-box');
if (!box) return;
box.innerHTML =
'<div style="text-align:center;padding:6px 4px;">' +
'<span class="badge badge-coral">' + sl.badge + '</span>' +
'<h3 style="margin:10px 0 8px;font-size:17px;">' + sl.title + '</h3>' +
'<div class="neo-inset" style="font-size:13px;line-height:1.6;text-align:left;">' + sl.desc + '</div>' +
'<div class="row-gap" style="justify-content:center;margin-top:12px;">' +
slides.map(function(_, i) {
return '<span style="width:10px;height:10px;border-radius:50%;display:inline-block;background:' + (i === idx ? 'var(--accent)' : 'rgba(148,163,184,0.4)') + ';"></span>';
}).join('') +
'</div>' +
'<div class="grid-2" style="gap:8px;margin-top:14px;">' +
(idx > 0
? '<button id="btn-ob-prev" class="btn btn-sm">← পেছনে</button>'
: '<button id="btn-ob-skip" class="btn btn-sm">এড়িয়ে যান</button>') +
(idx < slides.length - 1
? '<button id="btn-ob-next" class="btn btn-sm btn-coral">পরবর্তী →</button>'
: '<button id="btn-ob-done" class="btn btn-sm btn-green">শুরু করুন ✓</button>') +
'</div>' +
'</div>';
if (document.getElementById('btn-ob-prev')) document.getElementById('btn-ob-prev').onclick = function() { idx--; paintSlide(); };
if (document.getElementById('btn-ob-next')) document.getElementById('btn-ob-next').onclick = function() { idx++; paintSlide(); };
if (document.getElementById('btn-ob-skip')) document.getElementById('btn-ob-skip').onclick = function() { FS.Store.setGlobal('onboarding_seen_v1', true); if (FS.Auth && FS.Auth.syncCloudPrefs) FS.Auth.syncCloudPrefs({ onboarding_seen_v1: true }); FS.UI.closeModal(); };
if (document.getElementById('btn-ob-done')) document.getElementById('btn-ob-done').onclick = function() { FS.Store.setGlobal('onboarding_seen_v1', true); if (FS.Auth && FS.Auth.syncCloudPrefs) FS.Auth.syncCloudPrefs({ onboarding_seen_v1: true }); FS.UI.closeModal(); };
}
FS.UI.openModal('ফ্রেন্ডস সমবায় সমিতি — দ্রুত গাইড', '<div id="ob-slide-box"></div>', paintSlide);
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
renderPendingInvitesHtml: function(invites) {
var arr = Array.isArray(invites) ? invites : [];
if (!arr.length) return '';
return arr.map(function(inv) {
return '<div class="glass-card" style="border-left:4px solid var(--accent-green);padding:12px 14px;margin-bottom:12px;">' +
'<div class="row-between"><span class="badge badge-green">নতুন সমিতির আমন্ত্রণ</span><span class="muted">' + FS.formatDateBn(inv.created_at) + '</span></div>' +
'<div style="font-weight:700;font-size:15px;margin-top:6px;">"' + FS.esc(inv.somity_name) + '"-এ যোগদানের আমন্ত্রণ</div>' +
'<div class="muted" style="margin-top:3px;">অ্যাডমিন: ' + FS.esc(inv.invited_by_name || 'অ্যাডমিন') + ' • রোল: ' + FS.esc(FS.ROLE_LABELS[inv.role] || inv.role) + ' • শেয়ার: ' + FS.toBn(inv.shares || 1) + '</div>' +
'<div class="grid-2" style="gap:8px;margin-top:10px;">' +
'<button class="btn btn-sm btn-green" data-inv-act="accept" data-inv-id="' + FS.esc(inv.invite_id) + '">অনুমোদন (যোগ দিন) ✓</button>' +
'<button class="btn btn-sm btn-danger" data-inv-act="decline" data-inv-id="' + FS.esc(inv.invite_id) + '">বাতিল</button>' +
'</div>' +
'</div>';
}).join('');
},
bindPendingInviteButtons: function(rootEl, onDone) {
if (!rootEl) return;
rootEl.querySelectorAll('[data-inv-act]').forEach(function(btn) {
btn.onclick = async function() {
var dec = btn.getAttribute('data-inv-act');
var id = btn.getAttribute('data-inv-id');
btn.disabled = true;
var res = await FS.Api.call('member_invite_respond', { invite_id: id, decision: dec });
if (!res.ok) {
btn.disabled = false;
return FS.UI.toast(res.error || 'প্রক্রিয়াকরণ ব্যর্থ');
}
var s = FS.Auth.getSession();
if (s) {
if (Array.isArray(res.somities)) s.somities = res.somities;
if (Array.isArray(res.pending_invites)) s.pending_invites = res.pending_invites;
FS.Auth.saveSession(s);
}
FS.UI.toast(res.message || (dec === 'accept' ? 'সমিতিতে যুক্ত হয়েছেন ✓' : 'আমন্ত্রণ বাতিল হয়েছে'));
if (typeof onDone === 'function') onDone(res, dec);
};
});
},
openAccountModal: function() {
var session = FS.Auth.getSession();
if (!session || !session.user) return;
var isSaAcc = FS.Auth.isAppAdmin();
var accList = session.somities || [];
var accFlags = (FS.Auth.getAppConfig().feature_flags) || {};
var accAllowCreate = isSaAcc || accFlags.allow_somity_create !== false;
var accOwned = accList.filter(function(x) { return x.role === 'owner'; }).length;
var accQuota = session.somity_quota || { owned: accOwned, allowed: 1, can_create: accOwned < 1, pending_request: null, last_rejected: null };
var extraSomityHtml = (!isSaAcc && accList.length > 0 && accAllowCreate)
? ('<div class="neo-inset" style="margin-top:12px;">' +
'<div class="row-between">' +
'<div><strong>অতিরিক্ত সমিতি</strong><div class="muted" style="font-size:11.5px;">' + (accQuota.can_create ? 'নতুন সমিতি খোলার অনুমতি চালু আছে' : (accQuota.pending_request ? 'আবেদন অনুমোদনের অপেক্ষায়' : 'নতুন আরেকটি সমিতি খুলতে অনুমতি নিন')) + '</div></div>' +
(accQuota.can_create
? '<button id="btn-acc-create-som" class="btn btn-sm btn-coral">সমিতি খুলুন</button>'
: '<button id="btn-acc-req-qta" class="btn btn-sm btn-blue">' + (accQuota.pending_request ? 'স্ট্যাটাস' : 'অনুমতি চান') + '</button>') +
'</div>' +
'</div>')
: '';
FS.UI.openModal('অ্যাকাউন্ট ও নিরাপত্তা',
'<div class="neo-inset" style="margin-bottom:12px;">' +
'<div style="font-weight:700;font-size:15px;">' + FS.esc(session.user.name) + '</div>' +
'<div class="muted">মোবাইল: ' + FS.toBn(session.user.phone) + ' • আইডি: ' + FS.esc(session.user.user_id) + '</div>' +
'</div>' +
'<label class="field-lbl">বর্তমান PIN</label><input id="cp-old" type="password" class="neo-input" />' +
'<label class="field-lbl">নতুন PIN (কমপক্ষে ৪ ডিজিট)</label><input id="cp-new" type="password" class="neo-input" />' +
'<button id="btn-cp-save" class="btn btn-gold" style="width:100%;margin-top:12px;">PIN পরিবর্তন করুন</button>' +
'<div class="neo-inset" style="margin-top:12px;">' +
'<div class="row-between">' +
'<div><strong>নিরাপদ মোবাইল নম্বর পরিবর্তন</strong><div class="muted" style="font-size:11.5px;">' +
(session.phone_change_status && session.phone_change_status.status === 'pending'
? ('পেন্ডিং: ' + FS.toBn(session.phone_change_status.new_phone) + ' (অ্যাডমিন অনুমোদনের অপেক্ষায়)')
: 'সঞ্চয় ও সব সমিতি অক্ষুণ্ণ রেখে নতুন নম্বরে ট্রান্সফার করুন') +
'</div></div>' +
'<button id="btn-ph-mig-open" class="btn btn-sm btn-blue">' + (session.phone_change_status && session.phone_change_status.status === 'pending' ? 'স্ট্যাটাস' : 'আবেদন') + '</button>' +
'</div>' +
'</div>' +
'<div class="neo-inset" style="margin-top:12px;">' +
'<div class="row-between" style="margin-bottom:6px;"><strong>ডিভাইস ফিঙ্গারপ্রিন্ট / স্ক্রিন লক</strong>' +
'<span class="badge ' + (FS.AppLock && FS.AppLock.isBiometricEnabled() ? 'badge-green' : '') + '">' + (FS.AppLock && FS.AppLock.isBiometricEnabled() ? 'চালু ✓' : 'বন্ধ') + '</span></div>' +
'<div class="row-between">' +
'<div class="muted" style="font-size:11.5px;">ফোনের নিজস্ব ফিঙ্গারপ্রিন্ট বা স্ক্রিন লক দিয়ে অ্যাপ সুরক্ষিত রাখুন</div>' +
'<button id="btn-bio-toggle" class="btn btn-sm ' + (FS.AppLock && FS.AppLock.isBiometricEnabled() ? 'btn-danger' : 'btn-green') + '">' + (FS.AppLock && FS.AppLock.isBiometricEnabled() ? 'বন্ধ' : 'চালু করুন') + '</button>' +
'</div>' +
'</div>' +
'<div class="neo-inset" style="margin-top:12px;">' +
'<div class="row-between" style="margin-bottom:6px;"><strong>৪-ডিজিট কুইক অ্যাপ লক</strong>' +
'<span class="badge ' + (FS.AppLock && FS.AppLock.hasPinEnabled() ? 'badge-green' : '') + '">' + (FS.AppLock && FS.AppLock.hasPinEnabled() ? 'চালু ✓' : 'বন্ধ') + '</span></div>' +
'<div class="row-gap" style="flex-wrap:nowrap;">' +
'<input id="al-set-pin" type="password" inputmode="numeric" maxlength="4" class="neo-input" placeholder="৪ ডিজিট PIN" />' +
'<button id="btn-al-save" class="btn btn-sm btn-blue">' + (FS.AppLock && FS.AppLock.hasPinEnabled() ? 'বদলান' : 'চালু') + '</button>' +
(FS.AppLock && FS.AppLock.hasPinEnabled() ? '<button id="btn-al-off" class="btn btn-sm btn-danger">বন্ধ</button>' : '') +
'</div>' +
'</div>' +
'<div class="neo-inset" style="margin-top:12px;">' +
'<div class="row-between">' +
'<div><strong>বাংলা ভয়েস নোটিফিকেশন</strong><div class="muted" style="font-size:11.5px;">অ্যাডমিন রিকোয়েস্টে ১ বার বলবে (রাত ১২–সকাল ৬ বন্ধ)</div></div>' +
'<button id="btn-voice-toggle" class="btn btn-sm ' + (FS.Store.getGlobal('voice_notif_enabled', true) !== false ? 'btn-green' : '') + '">' + (FS.Store.getGlobal('voice_notif_enabled', true) !== false ? 'চালু ✓' : 'বন্ধ') + '</button>' +
'</div>' +
'<div class="grid-2" style="gap:8px;margin-top:8px;">' +
'<button id="btn-voice-test" class="btn btn-sm btn-blue">ভয়েস টেস্ট করুন</button>' +
'<button id="btn-bat-opt" class="btn btn-sm">' + (global.FriendsBridge && typeof global.FriendsBridge.isBatteryOptIgnored === 'function' && global.FriendsBridge.isBatteryOptIgnored() ? 'ব্যাটারি সেভার মুক্ত ✓' : 'ব্যাটারি পারমিশন') + '</button>' +
'</div>' +
'</div>' +
(FS.ErrorLog && FS.ErrorLog.list().some(function(e) { return e && !e.reported; })
? '<button id="btn-err-report" class="btn btn-sm" style="width:100%;margin-top:10px;">টেকনিক্যাল এরর রিপোর্ট পাঠান</button>'
: '') +
'<button id="btn-acc-guide" class="btn btn-sm btn-gold" style="width:100%;margin-top:10px;">অ্যাপ ব্যবহারের দ্রুত গাইড (৩ ধাপ)</button>' +
((FS.Auth.getAppConfig().tutorial_video_url) ? '<button id="btn-acc-video" class="btn btn-sm btn-blue" style="width:100%;margin-top:8px;">ভিডিও টিউটোরিয়াল দেখুন (২-৩ মি.) ↗</button>' : '') +
extraSomityHtml +
'<button id="btn-acc-out" class="btn btn-danger" style="width:100%;margin-top:12px;">নিরাপদ লগআউট</button>',
function() {
document.getElementById('btn-cp-save').onclick = async function() {
var res = await FS.Auth.changePin(document.getElementById('cp-old').value, document.getElementById('cp-new').value);
FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
if (res.ok) FS.UI.closeModal();
};
if (document.getElementById('btn-ph-mig-open')) {
document.getElementById('btn-ph-mig-open').onclick = function() {
FS.UI.closeModal();
FS.Launcher.openPhoneMigrationModal();
};
}
if (document.getElementById('btn-al-save')) {
document.getElementById('btn-al-save').onclick = async function() {
var r = await FS.AppLock.enable(document.getElementById('al-set-pin').value);
FS.UI.toast(r.ok ? '৪-ডিজিট কুইক অ্যাপ লক চালু হয়েছে ✓' : (r.error || 'ব্যর্থ'));
if (r.ok) { FS.UI.closeModal(); FS.Launcher.openAccountModal(); }
};
}
if (document.getElementById('btn-bio-toggle')) {
document.getElementById('btn-bio-toggle').onclick = function() {
if (!FS.AppLock) return;
if (FS.AppLock.isBiometricEnabled()) {
FS.AppLock.setBiometricEnabled(false);
FS.UI.toast('ডিভাইস ফিঙ্গারপ্রিন্ট লক বন্ধ করা হয়েছে');
FS.UI.closeModal();
FS.Launcher.openAccountModal();
return;
}
if (!FS.AppLock.isBiometricSupported()) {
return FS.UI.toast('ফোনের সেটিংসে আগে ফিঙ্গারপ্রিন্ট বা স্ক্রিন লক সেট করুন');
}
FS.AppLock.requestBiometricAuth('ফিঙ্গারপ্রিন্ট লক চালু করুন', 'নিশ্চিত করতে আপনার ফিঙ্গারপ্রিন্ট দিন', function(ok, msg) {
if (!ok) return FS.UI.toast(msg || 'যাচাই ব্যর্থ হয়েছে');
FS.AppLock.setBiometricEnabled(true);
FS.UI.toast('ডিভাইস ফিঙ্গারপ্রিন্ট লক চালু হয়েছে ✓');
FS.UI.closeModal();
FS.Launcher.openAccountModal();
});
};
}
if (document.getElementById('btn-al-off')) {
document.getElementById('btn-al-off').onclick = function() {
FS.AppLock.disablePinOnly();
FS.UI.toast('৪-ডিজিট PIN লক বন্ধ করা হয়েছে');
FS.UI.closeModal();
FS.Launcher.openAccountModal();
};
}
if (document.getElementById('btn-voice-test')) {
document.getElementById('btn-voice-test').onclick = function() {
if (global.FriendsBridge && typeof global.FriendsBridge.testVoiceNotification === 'function') {
global.FriendsBridge.testVoiceNotification();
FS.UI.toast('বাংলা ভয়েস টেস্ট বাজানো হচ্ছে...');
} else {
FS.UI.toast('অ্যান্ড্রয়েড অ্যাপে বাংলা ভয়েস টেস্ট কাজ করবে');
}
};
}
if (document.getElementById('btn-bat-opt')) {
document.getElementById('btn-bat-opt').onclick = function() {
if (global.FriendsBridge && typeof global.FriendsBridge.isBatteryOptIgnored === 'function' && global.FriendsBridge.isBatteryOptIgnored()) {
return FS.UI.toast('ব্যাকগ্রাউন্ড নোটিফিকেশনের জন্য ব্যাটারি পারমিশন ইতিমধ্যেই চালু আছে ✓');
}
if (global.FriendsBridge && typeof global.FriendsBridge.requestIgnoreBatteryOpt === 'function') {
global.FriendsBridge.requestIgnoreBatteryOpt();
} else {
FS.UI.toast('অ্যান্ড্রয়েড অ্যাপে ব্যাটারি পারমিশন সেট করুন');
}
};
}
if (document.getElementById('btn-err-report')) {
document.getElementById('btn-err-report').onclick = async function() {
var r = await FS.ErrorLog.reportPending();
FS.UI.toast(r.ok ? (r.message || 'রিপোর্ট পাঠানো হয়েছে ✓') : (r.error || 'পাঠাতে ব্যর্থ'));
if (r.ok) { FS.UI.closeModal(); FS.Launcher.openAccountModal(); }
};
}
if (document.getElementById('btn-voice-toggle')) {
document.getElementById('btn-voice-toggle').onclick = function() {
var nextV = !(FS.Store.getGlobal('voice_notif_enabled', true) !== false);
FS.Store.setGlobal('voice_notif_enabled', nextV);
if (FS.Auth && FS.Auth.syncCloudPrefs) FS.Auth.syncCloudPrefs({ voice_notif_enabled: nextV });
if (global.FriendsBridge && typeof global.FriendsBridge.setVoiceNotifEnabled === 'function') {
global.FriendsBridge.setVoiceNotifEnabled(nextV);
}
FS.UI.toast(nextV ? 'বাংলা ভয়েস নোটিফিকেশন চালু হয়েছে ✓' : 'বাংলা ভয়েস নোটিফিকেশন বন্ধ করা হয়েছে');
FS.UI.closeModal();
FS.Launcher.openAccountModal();
};
}
if (document.getElementById('btn-acc-guide')) {
document.getElementById('btn-acc-guide').onclick = function() {
FS.UI.closeModal();
FS.Launcher.openOnboardingGuideModal();
};
}
if (document.getElementById('btn-acc-video')) {
document.getElementById('btn-acc-video').onclick = function() {
var u = FS.Auth.getAppConfig().tutorial_video_url;
if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(u);
else window.open(u, '_blank');
};
}
if (document.getElementById('btn-acc-create-som')) {
document.getElementById('btn-acc-create-som').onclick = function() {
FS.UI.closeModal();
FS.Launcher.openCreateWizard();
};
}
if (document.getElementById('btn-acc-req-qta')) {
document.getElementById('btn-acc-req-qta').onclick = function() {
FS.UI.closeModal();
FS.Launcher.openQuotaRequestModal(accQuota);
};
}
document.getElementById('btn-acc-out').onclick = function() {
var pendCnt = (FS.Sync && typeof FS.Sync.getAllPendingCount === 'function') ? FS.Sync.getAllPendingCount(session.user.user_id) : 0;
var pendWarnHtml = pendCnt > 0
? '<div class="neo-inset" style="margin-bottom:10px;border-left:4px solid var(--accent);font-size:12.5px;"><strong>সতর্কতা: ' + FS.toBn(pendCnt) + 'টি অফলাইন এন্ট্রি এখনো সিঙ্ক হয়নি!</strong><div class="muted" style="margin-top:3px;">লগআউটের আগে এগুলো ক্লাউডে সিঙ্ক হবে যাতে কোনো হিসাব না হারায়।</div></div>'
: '<div class="neo-inset" style="margin-bottom:12px;">আপনার সব হিসাব ও সেটিংস ক্লাউডে সংরক্ষিত আছে — আবার লগইন করলেই সব ফিরে পাবেন। চাইলে অতিরিক্ত ব্যাকআপ নিয়ে লগআউট করতে পারেন।</div>';
FS.UI.openModal('নিরাপদ লগআউট ও সিঙ্ক',
pendWarnHtml +
'<button id="btn-lo-bk" class="btn btn-green" style="width:100%;margin-bottom:8px;">সিঙ্ক ও ব্যাকআপ সেভ করে লগআউট ✓</button>' +
'<button id="btn-lo-now" class="btn btn-danger" style="width:100%;">' + (pendCnt > 0 ? 'আগে সিঙ্ক করে লগআউট করুন' : 'সরাসরি লগআউট করুন') + '</button>',
function() {
async function finishLogout(withBackup) {
var b1 = document.getElementById('btn-lo-bk');
var b2 = document.getElementById('btn-lo-now');
if (b1) b1.disabled = true;
if (b2) b2.disabled = true;
if (FS.Sync && typeof FS.Sync.flushAllPending === 'function') {
FS.UI.toast('অফলাইন ডেটা ক্লাউডে সিঙ্ক হচ্ছে...');
var fl = await FS.Sync.flushAllPending(session.user.user_id);
if (fl && fl.remaining > 0) {
if (b1) b1.disabled = false;
if (b2) b2.disabled = false;
FS.UI.confirmModal('অফলাইন এন্ট্রি সিঙ্ক হয়নি!',
'ইন্টারনেট না থাকায় ' + FS.toBn(fl.remaining) + 'টি এন্ট্রি এখনো সার্ভারে যায়নি। তবুও লগআউট করলে এই ডিভাইস ক্লিয়ার হলে এগুলো হারাতে পারে। তবুও লগআউট করবেন?',
'তবুও লগআউট করুন',
async function() {
FS.UI.closeModal();
await FS.Auth.logout(true);
FS.App.activeSomityId = null;
FS.App.route();
}, true
);
return;
}
}
if (withBackup) {
var sid = FS.App.activeSomityId || (session.somities && session.somities[0] && session.somities[0].somity_id);
if (sid) {
var st = FS.Store.getSomityState(session.user.user_id, sid);
FS.Sync.saveLocalSnapshot(session.user.user_id, sid, st, 'লগআউট পূর্ববর্তী সেফটি ব্যাকআপ');
try { await FS.Api.call('backup_create', { somity_id: sid }); } catch (e) {}
}
}
FS.UI.closeModal();
await FS.Auth.logout(true);
FS.App.activeSomityId = null;
FS.App.route();
FS.UI.toast(withBackup ? 'সিঙ্ক ও ব্যাকআপ সংরক্ষণ করে লগআউট সম্পন্ন ✓' : 'নিরাপদ লগআউট সম্পন্ন ✓');
}
document.getElementById('btn-lo-bk').onclick = function() { finishLogout(true); };
document.getElementById('btn-lo-now').onclick = function() { finishLogout(false); };
}
);
};
}
);
},
openPhoneMigrationModal: function() {
var s = FS.Auth.getSession();
if (!s || !s.user) return;
var st = s.phone_change_status;
if (st && st.status === 'pending') {
FS.UI.openModal('মোবাইল নম্বর পরিবর্তন (পেন্ডিং)',
'<div class="neo-inset" style="margin-bottom:10px;font-size:13px;">' +
'<div class="row-between"><strong>স্ট্যাটাস</strong><span class="badge badge-blue">অ্যাপ অ্যাডমিন অনুমোদনের অপেক্ষায়</span></div>' +
'<div class="muted" style="margin-top:6px;">বর্তমান নম্বর: ' + FS.toBn(st.old_phone) + '</div>' +
'<div class="muted">নতুন নম্বর: <strong>' + FS.toBn(st.new_phone) + '</strong></div>' +
'<div class="muted">কারণ: ' + FS.esc(st.reason || '-') + '</div>' +
'</div>' +
'<div class="muted">অ্যাপ অ্যাডমিন অনুমোদন দিলেই আপনার সব সমিতি ও পাসবই নতুন নম্বরে ট্রান্সফার হয়ে যাবে এবং আপনি নতুন নম্বর দিয়ে লগইন করতে পারবেন।</div>'
);
return;
}
var rejHtml = (st && st.status === 'rejected')
? '<div class="neo-inset" style="margin-bottom:10px;border-left:4px solid var(--accent);font-size:12px;"><strong>আগের আবেদন বাতিল হয়েছিল:</strong> ' + FS.esc(st.admin_note || 'সঠিক তথ্য দিয়ে পুনরায় আবেদন করুন') + '</div>'
: '';
FS.UI.openModal('নিরাপদ মোবাইল নম্বর পরিবর্তন',
'<div class="neo-inset muted" style="margin-bottom:10px;font-size:12px;">সিম হারালে বা নম্বর বদলালে আপনার সব সমিতির সঞ্চয়, ঋণ ও পাসবই অক্ষুণ্ণ রেখেই নতুন নম্বরে অ্যাকাউন্ট মাইগ্রেট হবে।</div>' +
rejHtml +
'<label class="field-lbl">নতুন ১১-ডিজিট মোবাইল নম্বর *</label><input id="phm-new" type="tel" class="neo-input" placeholder="01XXXXXXXXX" />' +
'<label class="field-lbl">আপনার বর্তমান গোপন PIN (যাচাইয়ের জন্য) *</label><input id="phm-pin" type="password" class="neo-input" placeholder="****" />' +
'<label class="field-lbl">পরিবর্তনের কারণ *</label><input id="phm-reason" class="neo-input" placeholder="যেমন: পুরোনো সিম হারিয়ে গেছে" />' +
'<button id="btn-phm-send" class="btn btn-coral" style="width:100%;margin-top:14px;">নম্বর পরিবর্তনের আবেদন পাঠান</button>',
function() {
document.getElementById('btn-phm-send').onclick = async function() {
var b = document.getElementById('btn-phm-send');
var curPinVal = document.getElementById('phm-pin').value.trim();
var curPinH = await FS.Auth.hashPin(s.user.phone, curPinVal);
b.disabled = true; b.textContent = 'পাঠানো হচ্ছে...';
var r = await FS.Api.call('phone_change_request', {
current_pin: curPinVal,
current_pin_hash: curPinH,
new_phone: document.getElementById('phm-new').value.trim(),
reason: document.getElementById('phm-reason').value.trim()
});
b.disabled = false; b.textContent = 'নম্বর পরিবর্তনের আবেদন পাঠান';
FS.UI.toast(r.ok ? r.message : (r.error || 'আবেদন ব্যর্থ'));
if (r.ok) {
if (r.phone_change_status) { s.phone_change_status = r.phone_change_status; FS.Auth.saveSession(s); }
FS.UI.closeModal();
}
};
}
);
}
};
})(window);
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
FS.Launcher = Object.assign({}, FS._LauncherAuthParts || {}, {
renderLauncher: function(skipBgRefresh) {
var session = FS.Auth.getSession();
if (!session || !session.user) return FS.App.route();
var el = document.getElementById('view-launcher');
if (!skipBgRefresh) {
var prevSig = JSON.stringify({ s: session.somities || [], a: !!session.is_app_admin, c: session.app_config || {}, q: session.somity_quota || null, inv: session.pending_invites || [] });
FS.Api.call('me', {}).then(function(meRes) {
var latestS = FS.Auth.getSession();
if (!latestS || !latestS.user || !meRes || !meRes.ok || !Array.isArray(meRes.somities)) return;
latestS.somities = meRes.somities;
if (meRes.is_app_admin !== undefined) latestS.is_app_admin = !!meRes.is_app_admin;
if (meRes.ping_key) latestS.ping_key = meRes.ping_key;
if (meRes.must_change_pin !== undefined) latestS.must_change_pin = !!meRes.must_change_pin;
if (meRes.app_config) latestS.app_config = meRes.app_config;
if (meRes.somity_quota) latestS.somity_quota = meRes.somity_quota;
if (Array.isArray(meRes.pending_invites)) latestS.pending_invites = meRes.pending_invites;
if (meRes.phone_change_status !== undefined) latestS.phone_change_status = meRes.phone_change_status;
if (meRes.user_prefs && FS.Auth && FS.Auth.applyCloudPrefs) FS.Auth.applyCloudPrefs(meRes.user_prefs);
FS.Auth.saveSession(latestS);
if (latestS.must_change_pin && FS.App && FS.App.checkMandatoryPinChange) { FS.App.checkMandatoryPinChange(); return; }
var nextSig = JSON.stringify({ s: latestS.somities || [], a: !!latestS.is_app_admin, c: latestS.app_config || {}, q: latestS.somity_quota || null, inv: latestS.pending_invites || [] });
if (nextSig !== prevSig && !FS.App.activeSomityId && !FS.App.inAppAdmin) {
FS.Launcher.renderLauncher(true);
} else if (FS.Updater && latestS.app_config && latestS.app_config.apk_update) {
FS.Updater.checkAndEnforce(latestS.app_config.apk_update);
}
});
}
var isSuperAdmin = FS.Auth.isAppAdmin();
var appCfg = FS.Auth.getAppConfig();
var fFlags = appCfg.feature_flags || {};
var list = session.somities || [];
var ownedLocal = list.filter(function(x) { return x.role === 'owner'; }).length;
var quota = session.somity_quota || {
owned: ownedLocal,
allowed: isSuperAdmin ? 9999 : 1,
remaining: isSuperAdmin ? 9999 : Math.max(0, 1 - ownedLocal),
can_create: isSuperAdmin || ownedLocal < 1,
pending_request: null,
last_rejected: null
};
var flagAllowsCreate = isSuperAdmin || fFlags.allow_somity_create !== false;
var canCreateDirect = flagAllowsCreate && (isSuperAdmin || quota.can_create);
var needsQuotaReq = flagAllowsCreate && !isSuperAdmin && !quota.can_create;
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
var cachedSt = (FS.Store && session.user) ? FS.Store.getSomityState(session.user.user_id, s.somity_id) : null;
var unreadChat = (cachedSt && FS.Chat && typeof FS.Chat.getUnreadCount === 'function')
? FS.Chat.getUnreadCount(session.user.user_id, s.somity_id, cachedSt) : 0;
var pendingOps = (FS.Sync && session.user) ? FS.Sync.getPendingCount(session.user.user_id, s.somity_id) : 0;
var adminReqsCnt = 0;
if (cachedSt && s.role !== 'member') {
adminReqsCnt += (cachedSt.payment_requests || []).filter(function(r) { return r.status === 'pending'; }).length;
adminReqsCnt += (cachedSt.join_requests || []).length;
adminReqsCnt += (cachedSt.loan_requests || []).filter(function(r) { return r.status === 'pending'; }).length;
}
return '<div class="neo-card somity-card-item row-between" data-open-somity="' + FS.esc(s.somity_id) + '">' +
'<div class="row-gap">' +
'<img src="' + FS.esc(ico) + '" width="50" height="50" style="border-radius:15px;object-fit:cover;box-shadow:var(--shadow-out-sm);" alt="" />' +
'<div>' +
'<div style="font-weight:700;font-size:15.5px;">' + FS.esc(s.name) + '</div>' +
'<div class="row-gap" style="margin-top:5px;">' +
'<span class="badge badge-blue">' + FS.esc(FS.ROLE_LABELS[s.role] || s.role) + '</span>' +
(s.role !== 'member' ? '<span class="badge">কোড: ' + FS.esc(s.invite_code) + '</span>' : '') +
(unreadChat > 0 ? '<span class="badge badge-coral">💬 ' + FS.toBn(unreadChat > 99 ? '99+' : unreadChat) + '</span>' : '') +
(adminReqsCnt > 0 ? '<span class="badge badge-green">🔔 ' + FS.toBn(adminReqsCnt) + ' রিকোয়েস্ট</span>' : '') +
(pendingOps > 0 ? '<span class="badge">⏳ ' + FS.toBn(pendingOps) + ' পেন্ডিং</span>' : '') +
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
FS.Launcher.renderPendingInvitesHtml(session.pending_invites) +
((isSuperAdmin || list.length === 0)
? '<div class="grid-2" style="margin-bottom:16px;">' +
(canCreateDirect
? '<button id="btn-create-somity" class="btn btn-coral">' + FSIcons.svg('plus', 18) + (!isSuperAdmin && quota.owned >= 1 ? ' নতুন সমিতি (অনুমোদিত)' : ' নতুন সমিতি খুলুন') + '</button>'
: (needsQuotaReq
? (quota.pending_request
? '<button id="btn-req-quota" class="btn btn-blue">আবেদন পেন্ডিং...</button>'
: '<button id="btn-req-quota" class="btn btn-blue">' + FSIcons.svg('plus', 16) + ' নতুন সমিতির অনুমতি</button>')
: '')) +
'<button id="btn-join-code" class="btn btn-gold" ' + (flagAllowsCreate ? '' : 'style="grid-column:span 2;"') + '>' + FSIcons.svg('key', 18) + ' কোড দিয়ে যোগ দিন</button>' +
'</div>'
: '') +
'<div class="row-between" style="margin:8px 0 10px;">' +
'<span style="font-weight:700;color:var(--text-sub);">আমার সমিতিসমূহ (' + FS.toBn(list.length) + ')</span>' +
'<button id="btn-ln-refresh" class="btn btn-sm">' + FSIcons.svg('sync', 14) + ' রিফ্রেশ</button>' +
'</div>' +
cardsHtml;
el.querySelectorAll('[data-open-somity]').forEach(function(c) {
c.onclick = function() { FS.App.openSomity(c.getAttribute('data-open-somity')); };
});
if (document.getElementById('btn-create-somity')) document.getElementById('btn-create-somity').onclick = FS.Launcher.openCreateWizard;
if (document.getElementById('btn-req-quota')) document.getElementById('btn-req-quota').onclick = function() { FS.Launcher.openQuotaRequestModal(quota); };
if (document.getElementById('btn-open-sa')) document.getElementById('btn-open-sa').onclick = function() { FS.App.openAppAdmin(); };
if (FS.Updater) FS.Updater.checkAndEnforce(apk);
if (document.getElementById('btn-apk-dl')) document.getElementById('btn-apk-dl').onclick = function() {
if (FS.Updater) FS.Updater.openOptionalUpdateModal(apk);
else if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(apk.download_url);
else window.open(apk.download_url, '_blank');
};
if (document.getElementById('btn-join-code')) document.getElementById('btn-join-code').onclick = FS.Launcher.openJoinModal;
FS.Launcher.bindPendingInviteButtons(el, function(res, dec) {
if (dec === 'accept' && res.somity_id) FS.App.openSomity(res.somity_id);
else FS.Launcher.renderLauncher(true);
});
document.getElementById('btn-ln-acc').onclick = FS.Launcher.openAccountModal;
document.getElementById('btn-ln-refresh').onclick = function() { FS.UI.toast('আপডেট হচ্ছে...'); FS.Launcher.renderLauncher(); };
document.getElementById('btn-ln-theme').onclick = function() {
FS.setTheme(FS.getTheme() === 'dark-glass' ? 'neoglass-light' : 'dark-glass');
FS.Launcher.renderLauncher();
};
},
openCreateWizard: function() {
var step = 1;
var draft = {
name: '',
somity_type: 'monthly_savings',
icon_data_url: '',
start_month: FS.curPeriod(),
initial_deposit_per_share: 0,
owner_shares: 1,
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
'<label class="field-lbl">অ্যাডমিন হিসেবে আপনার ভূমিকা</label>' +
'<select id="cw-owner-sh" class="neo-select">' +
'<option value="1" ' + (Number(draft.owner_shares) > 0 ? 'selected' : '') + '>আমি শেয়ারহোল্ডার সদস্য (১ শেয়ার — নিয়মিত কিস্তি দেব)</option>' +
'<option value="0" ' + (Number(draft.owner_shares) === 0 ? 'selected' : '') + '>শুধু ম্যানেজার / অ্যাডমিন (০ শেয়ার — কিস্তিমুক্ত)</option>' +
'</select>' +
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
draft.owner_shares = Number(document.getElementById('cw-owner-sh').value) === 0 ? 0 : 1;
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
owner_shares: draft.owner_shares,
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
if (res.somity_quota) s.somity_quota = res.somity_quota;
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
openQuotaRequestModal: function(quota) {
var q = quota || {};
if (q.pending_request) {
FS.UI.openModal('সমিতি খোলার আবেদন (পেন্ডিং)',
'<div class="neo-inset" style="margin-bottom:10px;">' +
'<div class="row-between"><strong>স্ট্যাটাস</strong><span class="badge badge-blue">অ্যাপ অ্যাডমিন অনুমোদনের অপেক্ষায়</span></div>' +
'<div class="muted" style="margin-top:6px;">আপনার কারণ: ' + FS.esc(q.pending_request.reason || '-') + '</div>' +
'<div class="muted" style="margin-top:4px;">আবেদনের তারিখ: ' + FS.formatDateBn(q.pending_request.created_at) + '</div>' +
'</div>' +
'<div class="muted">অ্যাপ অ্যাডমিন অনুমোদন দিলেই আপনার লঞ্চারে নতুন সমিতি খোলার বাটন স্বয়ংক্রিয়ভাবে চালু হয়ে যাবে।</div>'
);
return;
}
var rejHtml = q.last_rejected
? ('<div class="neo-inset" style="margin-bottom:10px;border-left:4px solid var(--accent);font-size:12px;">' +
'<strong>আগের আবেদন বাতিল হয়েছে</strong>' +
'<div class="muted" style="margin-top:3px;">অ্যাডমিন নোট: ' + FS.esc(q.last_rejected.admin_note || 'বাতিল করা হয়েছিল') + '</div>' +
'<div class="muted">আপনি চাইলে নিচে সঠিক কারণ লিখে পুনরায় আবেদন করতে পারবেন।</div>' +
'</div>')
: '';
FS.UI.openModal('নতুন সমিতি খোলার অনুমতি আবেদন',
'<div class="neo-inset muted" style="margin-bottom:10px;font-size:12.5px;">' +
'প্রতিটি সাধারণ অ্যাকাউন্ট থেকে বিনা অনুমতিতে ১টি সমিতি খোলা যায়। আপনি ইতিমধ্যেই <strong>' + FS.toBn(q.owned || 1) + 'টি</strong> সমিতি পরিচালনা করছেন। আরেকটি নতুন সমিতি খুলতে অ্যাপ অ্যাডমিনের অনুমতি নিন।' +
'</div>' +
rejHtml +
'<label class="field-lbl">কেন নতুন আরেকটি সমিতি খুলতে চান? *</label>' +
'<textarea id="qta-reason" class="neo-textarea" rows="3" placeholder="যেমন: আমাদের নতুন শাখা / বাজার কমিটির জন্য আলাদা সমিতি খুলব"></textarea>' +
'<button id="btn-qta-send" class="btn btn-coral" style="width:100%;margin-top:14px;">অ্যাপ অ্যাডমিনের কাছে আবেদন পাঠান</button>',
function() {
document.getElementById('btn-qta-send').onclick = async function() {
var reason = document.getElementById('qta-reason').value.trim();
if (reason.length < 4) return FS.UI.toast('কমপক্ষে ৪ অক্ষরে সংক্ষিপ্ত কারণ লিখুন');
var b = document.getElementById('btn-qta-send');
b.disabled = true; b.textContent = 'পাঠানো হচ্ছে...';
var res = await FS.Api.call('somity_quota_request', { reason: reason });
b.disabled = false; b.textContent = 'অ্যাপ অ্যাডমিনের কাছে আবেদন পাঠান';
if (!res.ok) return FS.UI.toast(res.error || 'আবেদন পাঠাতে ব্যর্থ');
var s = FS.Auth.getSession();
if (s && res.somity_quota) { s.somity_quota = res.somity_quota; FS.Auth.saveSession(s); }
FS.UI.closeModal();
FS.UI.toast(res.message || 'আবেদন পাঠানো হয়েছে ✓');
FS.Launcher.renderLauncher(true);
};
}
);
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
});
})(window);
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
var userQuery = '';
var userFilter = 'all'; // all | online | dau | inactive
function presenceBadgeHtml(ts) {
var p = FS.formatLastActiveBn ? FS.formatLastActiveBn(ts) : { online: false, label: '-' };
return p.online
? '<span class="badge badge-green">🟢 অনলাইন</span>'
: '<span class="badge">⚪ ' + FS.esc(p.label) + '</span>';
}
function openTempPinModal(u) {
FS.UI.openModal('ইমার্জেন্সি অস্থায়ী PIN — ' + (u.name || 'ইউজার'),
'<div class="neo-inset muted" style="margin-bottom:10px;font-size:12px;">' +
'অস্থায়ী PIN সেট করলে ইউজারের বর্তমান সেশন লগআউট হবে এবং প্রথম লগইনেই নতুন গোপন PIN সেট করতে হবে।' +
'</div>' +
'<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
'<strong>' + FS.esc(u.name) + '</strong> • ' + FS.toBn(u.phone) +
'</div>' +
'<label class="field-lbl">নতুন অস্থায়ী PIN (কমপক্ষে ৪ ডিজিট) *</label>' +
'<input id="sa-tpin-val" type="text" inputmode="numeric" class="neo-input" placeholder="যেমন: 4321" />' +
'<button id="btn-sa-tpin-go" class="btn btn-coral" style="width:100%;margin-top:12px;">অস্থায়ী PIN সেট করুন</button>',
function() {
document.getElementById('btn-sa-tpin-go').onclick = async function() {
var pin = document.getElementById('sa-tpin-val').value.trim();
if (pin.length < 4) return FS.UI.toast('কমপক্ষে ৪ ডিজিটের PIN দিন');
var b = document.getElementById('btn-sa-tpin-go');
b.disabled = true; b.textContent = 'সেট হচ্ছে...';
var pinH = await FS.Auth.hashPin(u.phone, pin);
var r = await FS.Api.call('admin_user_temp_pin', { target_user_id: u.user_id, temp_pin: pin, temp_pin_hash: pinH });
b.disabled = false; b.textContent = 'অস্থায়ী PIN সেট করুন';
if (!r.ok) return FS.UI.toast(r.error || 'ব্যর্থ');
FS.UI.closeModal();
var msg = 'আসসালামু আলাইকুম ' + (u.name || '') + ', আপনার ফ্রেন্ডস সমবায় সমিতি অ্যাপের অস্থায়ী PIN: ' + pin + ' (মোবাইল: ' + u.phone + ')। প্রথম লগইনেই নতুন গোপন PIN সেট করুন।';
FS.UI.openModal('অস্থায়ী PIN প্রস্তুত ✓',
'<div class="neo-inset" style="margin-bottom:12px;font-size:13px;">' +
'<div><strong>ইউজার:</strong> ' + FS.esc(u.name) + ' (' + FS.toBn(u.phone) + ')</div>' +
'<div><strong>অস্থায়ী PIN:</strong> <span class="badge badge-coral">' + FS.esc(pin) + '</span></div>' +
'</div>' +
'<div class="grid-2" style="gap:8px;">' +
'<button id="btn-satp-sms" class="btn btn-sm btn-blue">SMS পাঠান</button>' +
'<button id="btn-satp-wa" class="btn btn-sm btn-green">WhatsApp পাঠান</button>' +
'</div>',
function() {
document.getElementById('btn-satp-sms').onclick = function() { FS.UI.sendFreeSms(u.phone, msg); };
document.getElementById('btn-satp-wa').onclick = function() { FS.UI.sendFreeWhatsApp(u.phone, msg); };
}
);
};
}
);
}
function openSomityUsersModal(somityObj) {
FS.UI.openModal('সদস্য ও অ্যাক্টিভিটি — ' + (somityObj.name || 'সমিতি'),
'<div id="sa-su-root"><div class="neo-inset muted-center">সদস্যদের লাইভ স্ট্যাটাস লোড হচ্ছে...</div></div>',
async function() {
var r = await FS.Api.call('admin_somity_users', { somity_id: somityObj.somity_id });
var root = document.getElementById('sa-su-root');
if (!root) return;
if (!r || !r.ok) {
root.innerHTML = '<div class="neo-inset muted-center">' + FS.esc((r && r.error) || 'লোড ব্যর্থ') + '</div>';
return;
}
var users = r.users || [];
root.innerHTML =
'<div class="grid-2" style="margin-bottom:10px;">' +
'<div class="neo-inset" style="padding:8px;"><div class="muted">মোট / অ্যাপ যুক্ত</div><strong>' + FS.toBn(r.total_members || 0) + ' / ' + FS.toBn(r.app_linked_count || 0) + ' জন</strong></div>' +
'<div class="neo-inset" style="padding:8px;"><div class="muted">এখন অনলাইন</div><strong style="color:var(--accent-green);">🟢 ' + FS.toBn(r.online_count || 0) + ' জন</strong></div>' +
'</div>' +
'<div style="max-height:54vh;overflow-y:auto;">' +
(users.length === 0
? '<div class="muted-center">কোনো সক্রিয় সদস্য নেই।</div>'
: users.map(function(u) {
return '<div class="neo-inset" style="margin-bottom:7px;padding:9px;font-size:12.5px;">' +
'<div class="row-between" style="align-items:flex-start;">' +
'<div><strong>' + FS.esc(u.name) + '</strong> <span class="badge badge-blue">' + FS.esc(FS.ROLE_LABELS[u.role] || u.role) + '</span>' +
'<div class="muted" style="margin-top:2px;">' + FS.toBn(u.phone) + (u.app_linked ? '' : ' • অফলাইন সদস্য') + '</div></div>' +
presenceBadgeHtml(u.last_active_at) +
'</div>' +
(u.app_linked && u.role !== 'owner'
? '<div class="row-gap" style="margin-top:7px;justify-content:flex-end;">' +
'<button class="btn btn-sm btn-gold" data-su-mkown="' + FS.esc(u.user_id) + '" data-su-name="' + FS.esc(u.name) + '">Owner হস্তান্তর</button>' +
'</div>'
: '') +
'</div>';
}).join('')) +
'</div>';
root.querySelectorAll('[data-su-mkown]').forEach(function(btn) {
btn.onclick = function() {
var targetUid = btn.getAttribute('data-su-mkown');
var targetName = btn.getAttribute('data-su-name');
FS.UI.confirmModal('ইমার্জেন্সি Owner হস্তান্তর',
'আপনি কি নিশ্চিতভাবে "' + somityObj.name + '"-এর Owner দায়িত্ব ' + targetName + '-এর কাছে হস্তান্তর করতে চান?',
'হ্যাঁ, Owner করুন',
async function() {
var tr = await FS.Api.call('member_transfer_owner', { somity_id: somityObj.somity_id, target_user_id: targetUid });
FS.UI.toast(tr.ok ? tr.message : (tr.error || 'ব্যর্থ'));
if (tr.ok) {
FS.UI.closeModal();
FS.AppAdmin.render(document.getElementById('view-app-admin'), true);
}
}, true
);
};
});
}
);
}
function openSomityMetaModal(somityObj) {
var m = somityObj.meta || {};
FS.UI.openModal('প্ল্যান, লিমিট ও নোটিশ — ' + (somityObj.name || 'সমিতি'),
'<label class="field-lbl">এই সমিতির জন্য নির্দিষ্ট নোটিশ (হোম পেজে দেখাবে)</label>' +
'<textarea id="sm-notice" class="neo-textarea" rows="2" placeholder="খালি রাখলে কোনো নোটিশ দেখাবে না">' + FS.esc(m.somity_notice || '') + '</textarea>' +
'<div class="grid-2">' +
'<div><label class="field-lbl">সর্বোচ্চ সদস্য সীমা (০ = সীমাহীন)</label><input id="sm-maxmem" type="number" class="neo-input" value="' + Number(m.max_members || 0) + '" /></div>' +
'<div><label class="field-lbl">সাবস্ক্রিপশন মেয়াদ (ঐচ্ছিক)</label><input id="sm-exp" type="date" class="neo-input" value="' + FS.esc(m.expiry_date || '') + '" /></div>' +
'</div>' +
'<label class="field-lbl">স্থগিত (Suspend) কারণ (শুধু স্থগিত থাকলে দেখাবে)</label>' +
'<input id="sm-susp" class="neo-input" value="' + FS.esc(m.suspend_reason || '') + '" placeholder="যেমন: মেয়াদ শেষ / যাচাই বাকি" />' +
'<button id="btn-sm-save" class="btn btn-coral" style="width:100%;margin-top:14px;">সেভ করুন ✓</button>',
function() {
document.getElementById('btn-sm-save').onclick = async function() {
var b = document.getElementById('btn-sm-save');
b.disabled = true; b.textContent = 'সেভ হচ্ছে...';
var r = await FS.Api.call('admin_set_somity_meta', {
somity_id: somityObj.somity_id,
somity_notice: document.getElementById('sm-notice').value.trim(),
max_members: Math.max(0, Number(document.getElementById('sm-maxmem').value || 0)),
expiry_date: document.getElementById('sm-exp').value.trim(),
suspend_reason: document.getElementById('sm-susp').value.trim()
});
b.disabled = false; b.textContent = 'সেভ করুন ✓';
FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
if (r.ok) {
FS.UI.closeModal();
FS.AppAdmin.render(document.getElementById('view-app-admin'), true);
}
};
}
);
}
function renderGlobalUsersTab(slot) {
slot.innerHTML =
'<div class="neo-card" style="padding:12px;">' +
'<div class="row-gap" style="flex-wrap:nowrap;margin-bottom:8px;">' +
'<input id="sa-usr-q" class="neo-input" value="' + FS.esc(userQuery) + '" placeholder="নাম, মোবাইল নম্বর বা ইউজার আইডি খুঁজুন..." style="flex:1;" />' +
'<button id="btn-sa-usr-go" class="btn btn-sm btn-blue">খুঁজুন</button>' +
'</div>' +
'<div class="chip-bar" style="padding:0;">' +
[['all', 'সব ইউজার'], ['online', '🟢 অনলাইন'], ['dau', 'আজ অ্যাক্টিভ'], ['inactive', 'নিষ্ক্রিয় ৩০+ দিন']].map(function(c) {
return '<button class="chip-btn ' + (userFilter === c[0] ? 'active' : '') + '" data-suf="' + c[0] + '">' + c[1] + '</button>';
}).join('') +
'</div>' +
'</div>' +
'<div id="sa-usr-list"><div class="neo-card muted-center">ইউজার তালিকা লোড হচ্ছে...</div></div>';
var loadedUsers = [];
async function loadUsers(offset, append) {
var listEl = document.getElementById('sa-usr-list');
if (!append && listEl) listEl.innerHTML = '<div class="neo-card muted-center">ইউজার তালিকা লোড হচ্ছে...</div>';
var r = await FS.Api.call('admin_users_list', { query: userQuery, filter: userFilter, offset: offset || 0, limit: 50 });
listEl = document.getElementById('sa-usr-list');
if (!listEl) return;
if (!r || !r.ok) {
listEl.innerHTML = '<div class="neo-card muted-center">' + FS.esc((r && r.error) || 'লোড ব্যর্থ') + '</div>';
return;
}
loadedUsers = append ? loadedUsers.concat(r.users || []) : (r.users || []);
if (!loadedUsers.length) {
listEl.innerHTML = '<div class="glass-card muted-center">এই ফিল্টারে কোনো ইউজার পাওয়া যায়নি।</div>';
return;
}
listEl.innerHTML =
'<div class="muted" style="margin-bottom:8px;font-size:12px;">মোট পাওয়া গেছে: <strong>' + FS.toBn(r.total || loadedUsers.length) + ' জন</strong></div>' +
loadedUsers.map(function(u) {
var somTags = (u.somities || []).map(function(sm) {
return '<span class="badge">' + FS.esc(sm.somity_name) + ' (' + FS.esc(FS.ROLE_LABELS[sm.role] || sm.role) + ')</span>';
}).join(' ');
return '<div class="neo-card">' +
'<div class="row-between" style="align-items:flex-start;">' +
'<div>' +
'<div style="font-weight:700;font-size:15px;">' + FS.esc(u.name) + (u.is_app_admin ? ' <span class="badge badge-coral">Super Admin</span>' : '') + '</div>' +
'<div class="muted">' + FS.toBn(u.phone) + ' • ' + FS.esc(u.user_id) + (u.must_change_pin ? ' • <span style="color:var(--accent);">PIN পরিবর্তন বাকি</span>' : '') + '</div>' +
'</div>' +
presenceBadgeHtml(u.last_active_at) +
'</div>' +
(somTags ? '<div class="row-gap" style="margin-top:7px;gap:5px;">' + somTags + '</div>' : '<div class="muted" style="margin-top:5px;font-size:11.5px;">কোনো সমিতিতে যুক্ত নেই</div>') +
(!u.is_app_admin
? '<div class="row-gap" style="margin-top:10px;justify-content:flex-end;gap:6px;">' +
'<button class="btn btn-sm btn-gold" data-su-tpin="' + FS.esc(u.user_id) + '">অস্থায়ী PIN</button>' +
'<button class="btn btn-sm btn-danger" data-su-flog="' + FS.esc(u.user_id) + '">ফোর্স লগআউট</button>' +
'</div>'
: '') +
'</div>';
}).join('') +
(r.has_more ? '<button id="btn-sa-usr-more" class="btn btn-sm btn-blue" style="width:100%;margin-top:6px;">আরও ইউজার দেখুন</button>' : '');
listEl.querySelectorAll('[data-su-flog]').forEach(function(btn) {
btn.onclick = function() {
var uid = btn.getAttribute('data-su-flog');
var u = loadedUsers.find(function(x) { return x.user_id === uid; });
FS.UI.confirmModal('ফোর্স লগআউট নিশ্চিত করুন',
'আপনি কি ' + (u ? u.name : uid) + '-এর সক্রিয় সেশন তাৎক্ষণিকভাবে বাতিল করতে চান?',
'হ্যাঁ, লগআউট করুন',
async function() {
var res = await FS.Api.call('admin_user_force_logout', { target_user_id: uid });
FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
if (res.ok) loadUsers(0, false);
}, true
);
};
});
listEl.querySelectorAll('[data-su-tpin]').forEach(function(btn) {
btn.onclick = function() {
var uid = btn.getAttribute('data-su-tpin');
var u = loadedUsers.find(function(x) { return x.user_id === uid; });
if (u) openTempPinModal(u);
};
});
if (document.getElementById('btn-sa-usr-more')) {
document.getElementById('btn-sa-usr-more').onclick = function() { loadUsers(loadedUsers.length, true); };
}
}
document.getElementById('btn-sa-usr-go').onclick = function() {
userQuery = document.getElementById('sa-usr-q').value.trim();
loadUsers(0, false);
};
document.getElementById('sa-usr-q').onkeydown = function(e) {
if (e.key === 'Enter') { userQuery = document.getElementById('sa-usr-q').value.trim(); loadUsers(0, false); }
};
slot.querySelectorAll('[data-suf]').forEach(function(b) {
b.onclick = function() {
userFilter = b.getAttribute('data-suf');
slot.querySelectorAll('[data-suf]').forEach(function(x) { x.classList.toggle('active', x === b); });
loadUsers(0, false);
};
});
loadUsers(0, false);
}
function renderServerHealthHtml(data) {
var h = (data && data.server_health) || { props_kb: 0, props_limit_kb: 500, keep_warm_active: false };
var pct = Math.min(100, Math.round((Number(h.props_kb || 0) / Math.max(1, Number(h.props_limit_kb || 500))) * 100));
return '<div class="neo-card">' +
'<div class="row-between" style="margin-bottom:8px;">' +
'<div><strong>সার্ভার হেলথ ও কোটা মনিটর</strong><div class="muted">GAS ScriptProperties ও কোল্ড-স্টার্ট সুরক্ষা</div></div>' +
'<span class="badge ' + (h.keep_warm_active ? 'badge-green' : 'badge-coral') + '">' + (h.keep_warm_active ? 'Keep-Warm চালু ✓' : 'Keep-Warm বন্ধ') + '</span>' +
'</div>' +
'<div class="neo-inset" style="margin-bottom:10px;padding:10px;">' +
'<div class="row-between" style="font-size:12.5px;margin-bottom:5px;"><span>ScriptProperties স্টোরেজ</span><strong>' + FS.toBn(h.props_kb || 0) + ' KB / ' + FS.toBn(h.props_limit_kb || 500) + ' KB (' + FS.toBn(pct) + '%)</strong></div>' +
'<div class="neo-prog-track"><div class="neo-prog-fill" style="width:' + pct + '%;' + (pct > 75 ? 'background:var(--danger-grad);' : '') + '"></div></div>' +
'</div>' +
'<button id="btn-sa-keepwarm" class="btn btn-sm ' + (h.keep_warm_active ? 'btn-danger' : 'btn-green') + '" style="width:100%;">' +
(h.keep_warm_active ? 'Keep-Warm (১০ মিনিট) বন্ধ করুন' : '১-ট্যাপ Keep-Warm চালু করুন (সার্ভার ফাস্ট রাখুন ✓)') +
'</button>' +
'</div>';
}
FS._AppAdminExt = {
presenceBadgeHtml: presenceBadgeHtml,
openSomityUsersModal: openSomityUsersModal,
openSomityMetaModal: openSomityMetaModal,
renderGlobalUsersTab: renderGlobalUsersTab,
renderServerHealthHtml: renderServerHealthHtml
};
})(window);
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
var activeTab = 'overview';
var somityFilter = 'all';
var somityQuery = '';
var cachedOverview = null;
var cachedAt = 0;
function paintActiveTab(container, res) {
if (!container || !res) return;
var pHo = (res.stats && res.stats.pending_handovers) || 0;
var hoTabEl = document.getElementById('sa-tab-ho');
if (hoTabEl) hoTabEl.textContent = pHo > 0 ? ('হ্যান্ডওভার (' + FS.toBn(pHo) + ')') : 'হ্যান্ডওভার';
var pRst = (res.stats && res.stats.pending_restores) || 0;
var rstTabEl = document.getElementById('sa-tab-rst');
if (rstTabEl) rstTabEl.textContent = pRst > 0 ? ('রিস্টোর (' + FS.toBn(pRst) + ')') : 'রিস্টোর';
var pQta = (res.stats && res.stats.pending_quotas) || 0;
var qtaTabEl = document.getElementById('sa-tab-qta');
if (qtaTabEl) qtaTabEl.textContent = pQta > 0 ? ('কোটা (' + FS.toBn(pQta) + ')') : 'কোটা';
var pPhm = (res.stats && res.stats.pending_phone_changes) || 0;
var phmTabEl = document.getElementById('sa-tab-phm');
if (phmTabEl) phmTabEl.textContent = pPhm > 0 ? ('নম্বর (' + FS.toBn(pPhm) + ')') : 'নম্বর';
var slot = document.getElementById('sa-slot');
if (!slot) return;
if (activeTab === 'overview') renderOverviewFlags(slot, res);
else if (activeTab === 'branches') renderBranches(slot, res);
else if (activeTab === 'users' && FS._AppAdminExt) FS._AppAdminExt.renderGlobalUsersTab(slot);
else if (activeTab === 'handovers') renderHandoversTab(slot, res);
else if (activeTab === 'restores') renderRestoresTab(slot, res);
else if (activeTab === 'quotas') renderQuotasTab(slot, res);
else if (activeTab === 'phone_changes') renderPhoneChangesTab(slot, res);
else if (activeTab === 'broadcast') renderBroadcastApk(slot, res);
else renderSystemTools(slot, res);
}
FS.AppAdmin = {
render: async function(container, forceRefresh) {
if (!FS.Auth.isAppAdmin()) {
FS.App.exitAppAdmin();
return;
}
if (!cachedOverview && FS.Store) {
var persisted = FS.Store.getGlobal('sa_overview_cache', null);
if (persisted && persisted.ok) cachedOverview = persisted;
}
container.innerHTML =
'<div class="row-between" style="margin-bottom:12px;">' +
'<div>' +
'<span class="badge badge-coral">SUPER ADMIN • স্তর ১</span>' +
'<h2 style="margin:4px 0 0;font-size:19px;">অ্যাপ কন্ট্রোল সেন্টার</h2>' +
'</div>' +
'<div class="row-gap" style="gap:6px;">' +
'<button id="btn-sa-refresh" class="btn btn-sm" title="রিফ্রেশ">' + FSIcons.svg('sync', 14) + '</button>' +
'<button id="btn-sa-back" class="btn btn-sm">← লঞ্চার</button>' +
'</div>' +
'</div>' +
'<div class="seg-tabs">' +
'<button class="seg-tab ' + (activeTab === 'overview' ? 'active' : '') + '" data-sat="overview">ফ্ল্যাগ</button>' +
'<button class="seg-tab ' + (activeTab === 'branches' ? 'active' : '') + '" data-sat="branches">সমিতি</button>' +
'<button class="seg-tab ' + (activeTab === 'users' ? 'active' : '') + '" data-sat="users">ইউজার</button>' +
'<button class="seg-tab ' + (activeTab === 'handovers' ? 'active' : '') + '" data-sat="handovers" id="sa-tab-ho">হ্যান্ডওভার</button>' +
'<button class="seg-tab ' + (activeTab === 'restores' ? 'active' : '') + '" data-sat="restores" id="sa-tab-rst">রিস্টোর</button>' +
'<button class="seg-tab ' + (activeTab === 'quotas' ? 'active' : '') + '" data-sat="quotas" id="sa-tab-qta">কোটা</button>' +
'<button class="seg-tab ' + (activeTab === 'phone_changes' ? 'active' : '') + '" data-sat="phone_changes" id="sa-tab-phm">নম্বর</button>' +
'<button class="seg-tab ' + (activeTab === 'broadcast' ? 'active' : '') + '" data-sat="broadcast">নোটিশ/APK</button>' +
'<button class="seg-tab ' + (activeTab === 'system' ? 'active' : '') + '" data-sat="system">সার্ভার</button>' +
'</div>' +
'<div id="sa-slot">' + (cachedOverview ? '' : '<div class="neo-card muted-center">ডেটা লোড হচ্ছে...</div>') + '</div>';
document.getElementById('btn-sa-back').onclick = function() { FS.App.exitAppAdmin(); };
document.getElementById('btn-sa-refresh').onclick = function() {
FS.UI.toast('আপডেট হচ্ছে...');
FS.AppAdmin.render(container, true);
};
container.querySelectorAll('[data-sat]').forEach(function(b) {
b.onclick = function() {
activeTab = b.getAttribute('data-sat');
container.querySelectorAll('[data-sat]').forEach(function(x) {
x.classList.toggle('active', x.getAttribute('data-sat') === activeTab);
});
if (cachedOverview) paintActiveTab(container, cachedOverview);
else FS.AppAdmin.render(container, true);
};
});
if (cachedOverview) {
paintActiveTab(container, cachedOverview);
}
var isFresh = cachedOverview && cachedAt > 0 && (Date.now() - cachedAt < 20000);
if (isFresh && !forceRefresh) return;
var res = await FS.Api.call('admin_overview', {});
if (!res.ok) {
if (!cachedOverview) {
var sEl = document.getElementById('sa-slot');
if (sEl) sEl.innerHTML = '<div class="neo-card muted-center">' + FS.esc(res.error || 'লোড ব্যর্থ') + '</div>';
}
return;
}
cachedOverview = res;
cachedAt = Date.now();
if (FS.Store) FS.Store.setGlobal('sa_overview_cache', res);
var s = FS.Auth.getSession();
if (s && res.app_config) { s.app_config = res.app_config; FS.Auth.saveSession(s); }
if (FS.App && FS.App.inAppAdmin) {
paintActiveTab(container, res);
}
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
'<div class="neo-card" style="padding:12px;">' +
'<div class="row-between" style="margin-bottom:8px;"><strong>লাইভ অ্যাক্টিভিটি ও গ্রোথ ড্যাশবোর্ড</strong><span class="badge badge-green">🟢 ' + FS.toBn(st.online_now || 0) + ' জন অনলাইন</span></div>' +
'<div class="grid-2">' +
'<div class="neo-inset" style="padding:8px;"><div class="muted">আজ অ্যাক্টিভ (DAU)</div><strong style="color:var(--accent-blue);">' + FS.toBn(st.dau || 0) + ' জন</strong></div>' +
'<div class="neo-inset" style="padding:8px;"><div class="muted">৭ দিনে (WAU)</div><strong>' + FS.toBn(st.wau || 0) + ' জন</strong></div>' +
'<div class="neo-inset" style="padding:8px;"><div class="muted">৩০ দিনে (MAU)</div><strong style="color:var(--accent-green);">' + FS.toBn(st.mau || 0) + ' জন</strong></div>' +
'<div class="neo-inset" style="padding:8px;"><div class="muted">নিষ্ক্রিয় সমিতি (৩০+ দিন)</div><strong style="color:var(--accent);">' + FS.toBn(st.inactive_somities_30d || 0) + ' টি</strong></div>' +
'</div>' +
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
[['all', 'সব (' + FS.toBn(all.length) + ')'], ['active', 'সক্রিয়'], ['inactive_30d', 'নিষ্ক্রিয় ৩০+ দিন'], ['pending', 'পেন্ডিং'], ['suspended', 'স্থগিত']].map(function(c) {
return '<button class="chip-btn ' + (somityFilter === c[0] ? 'active' : '') + '" data-sbf="' + c[0] + '">' + c[1] + '</button>';
}).join('') +
'</div>' +
'<div id="sa-br-list"></div>';
function draw() {
var q = somityQuery.toLowerCase();
var list = all.filter(function(s) {
if (somityFilter === 'inactive_30d' && !s.inactive_30d) return false;
else if (somityFilter !== 'all' && somityFilter !== 'inactive_30d' && s.status !== somityFilter) return false;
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
var ownBadge = FS._AppAdminExt ? FS._AppAdminExt.presenceBadgeHtml(s.owner_last_active_at) : '';
var sMeta = s.meta || {};
var bkLbl = sMeta.last_backup_at ? FS.formatDateBn(sMeta.last_backup_at) : 'ব্যাকআপ নেই';
var limLbl = sMeta.max_members > 0 ? (' / লিমিট ' + FS.toBn(sMeta.max_members)) : '';
return '<div class="neo-card">' +
'<div class="row-between" style="align-items:flex-start;">' +
'<div>' +
'<div style="font-weight:700;font-size:15px;">' + FS.esc(s.name) + '</div>' +
'<div class="muted">কোড: <strong>' + FS.esc(s.invite_code) + '</strong> • সদস্য: ' + FS.toBn(s.member_count || 0) + limLbl + ' • অ্যাপ যুক্ত: ' + FS.toBn(s.app_linked_count || 0) + ' • 🟢 ' + FS.toBn(s.online_count || 0) + '</div>' +
'<div class="row-gap" style="margin-top:4px;gap:5px;"><span class="muted">মালিক: ' + FS.esc(s.owner_label) + '</span>' + ownBadge + '</div>' +
'<div class="muted" style="font-size:11.5px;margin-top:3px;">শেষ ব্যাকআপ: ' + FS.esc(bkLbl) + (sMeta.expiry_date ? (' • মেয়াদ: ' + FS.esc(sMeta.expiry_date)) : '') + '</div>' +
(sMeta.somity_notice ? '<div class="muted" style="font-size:11.5px;color:var(--accent-blue);margin-top:2px;">নোটিশ: ' + FS.esc(sMeta.somity_notice.slice(0, 60)) + '</div>' : '') +
(s.status === 'suspended' && sMeta.suspend_reason ? '<div class="muted" style="font-size:11.5px;color:var(--accent);margin-top:2px;">স্থগিত কারণ: ' + FS.esc(sMeta.suspend_reason) + '</div>' : '') +
'</div>' +
stBadge +
'</div>' +
'<div class="row-gap" style="margin-top:10px;justify-content:flex-end;gap:6px;">' +
'<button class="btn btn-sm btn-blue" data-sa-susers="' + FS.esc(s.somity_id) + '">সদস্য ও অ্যাক্টিভিটি</button>' +
'<button class="btn btn-sm" data-sa-smeta="' + FS.esc(s.somity_id) + '">প্ল্যান/নোটিশ</button>' +
(s.status !== 'active' ? '<button class="btn btn-sm btn-green" data-sa-st="' + FS.esc(s.somity_id) + '" data-next="active">চালু</button>' : '') +
(s.status === 'active' ? '<button class="btn btn-sm btn-danger" data-sa-st="' + FS.esc(s.somity_id) + '" data-next="suspended">স্থগিত</button>' : '') +
'<button class="btn btn-sm btn-blue" data-sa-rb="' + FS.esc(s.somity_id) + '">শিট বিল্ড</button>' +
'<button class="btn btn-sm btn-gold" data-sa-bk="' + FS.esc(s.somity_id) + '">ব্যাকআপ</button>' +
'</div>' +
'</div>';
}).join('') + (data.somities_paging && data.somities_paging.has_more
? '<button id="btn-sa-br-more" class="btn btn-sm btn-blue" style="width:100%;margin-top:8px;">আরও সমিতি লোড করুন (' + FS.toBn(all.length) + ' / ' + FS.toBn(data.somities_paging.total) + ')</button>'
: '');
if (document.getElementById('btn-sa-br-more')) {
document.getElementById('btn-sa-br-more').onclick = async function() {
var mb = document.getElementById('btn-sa-br-more');
mb.disabled = true; mb.textContent = 'লোড হচ্ছে...';
var nextOff = all.length;
var moreRes = await FS.Api.call('admin_overview', { branch_offset: nextOff, branch_limit: 50 });
if (moreRes && moreRes.ok && Array.isArray(moreRes.somities)) {
var seen = {};
all.forEach(function(x) { seen[x.somity_id] = true; });
moreRes.somities.forEach(function(x) { if (!seen[x.somity_id]) all.push(x); });
data.somities = all;
data.somities_paging = moreRes.somities_paging || { offset: nextOff, limit: 50, total: all.length, has_more: false };
draw();
} else {
mb.disabled = false; mb.textContent = 'পুনরায় চেষ্টা করুন';
}
};
}
box.querySelectorAll('[data-sa-susers]').forEach(function(b) {
b.onclick = function() {
var sObj = all.find(function(x) { return x.somity_id === b.getAttribute('data-sa-susers'); });
if (sObj && FS._AppAdminExt) FS._AppAdminExt.openSomityUsersModal(sObj);
};
});
box.querySelectorAll('[data-sa-smeta]').forEach(function(b) {
b.onclick = function() {
var sObj = all.find(function(x) { return x.somity_id === b.getAttribute('data-sa-smeta'); });
if (sObj && FS._AppAdminExt) FS._AppAdminExt.openSomityMetaModal(sObj);
};
});
box.querySelectorAll('[data-sa-st]').forEach(function(b) {
b.onclick = async function() {
var sid = b.getAttribute('data-sa-st');
var nextSt = b.getAttribute('data-next');
if (nextSt === 'suspended') {
FS.UI.openModal('সমিতি স্থগিত করুন',
'<label class="field-lbl">স্থগিত করার কারণ (সদস্যরা অ্যাপে দেখতে পাবেন)</label>' +
'<input id="sa-susp-rsn" class="neo-input" placeholder="যেমন: নিয়ম ভঙ্গ / সাবস্ক্রিপশন নবায়ন বাকি" />' +
'<button id="btn-sa-susp-ok" class="btn btn-danger" style="width:100%;margin-top:12px;">স্থগিত নিশ্চিত করুন</button>',
function() {
document.getElementById('btn-sa-susp-ok').onclick = async function() {
var rsn = document.getElementById('sa-susp-rsn').value.trim();
var res = await FS.Api.call('admin_set_somity_status', { somity_id: sid, status: 'suspended', suspend_reason: rsn });
FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
if (res.ok) { FS.UI.closeModal(); FS.AppAdmin.render(document.getElementById('view-app-admin'), true); }
};
}
);
return;
}
var res = await FS.Api.call('admin_set_somity_status', { somity_id: sid, status: nextSt });
FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
if (res.ok) FS.AppAdmin.render(document.getElementById('view-app-admin'), true);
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
'<h3 style="margin:0 0 8px;">বাংলা ভিডিও টিউটোরিয়াল লিংক (২–৩ মিনিট)</h3>' +
'<div class="muted" style="margin-bottom:8px;">YouTube বা Google Drive ভিডিও লিংক দিলে লগইন সাহায্য ও অ্যাকাউন্ট মেনুতে "ভিডিও টিউটোরিয়াল দেখুন" বাটন দেখাবে।</div>' +
'<input id="sa-tut-url" type="url" class="neo-input" value="' + FS.esc(cfg.tutorial_video_url || '') + '" placeholder="https://youtu.be/..." />' +
'<button id="btn-sa-tut" class="btn btn-blue" style="width:100%;margin-top:10px;">ভিডিও গাইড লিংক সেভ করুন</button>' +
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
document.getElementById('btn-sa-tut').onclick = async function() {
var res = await FS.Api.call('admin_update_config', { app_config: { tutorial_video_url: document.getElementById('sa-tut-url').value.trim() } });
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
var healthHtml = FS._AppAdminExt ? FS._AppAdminExt.renderServerHealthHtml(data) : '';
slot.innerHTML =
healthHtml +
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
'</div>' +
(function() {
var cLogs = (data && Array.isArray(data.crash_logs)) ? data.crash_logs : [];
return '<div class="neo-card">' +
'<div class="row-between" style="margin-bottom:8px;">' +
'<div><strong>রিমোট ক্র্যাশ ও এরর লগ (' + FS.toBn(cLogs.length) + ')</strong><div class="muted">সর্বশেষ ডিভাইস এরর (Zero-PII স্যানিটাইজড)</div></div>' +
(cLogs.length ? '<button id="btn-sa-clear-crash" class="btn btn-sm btn-danger">সব মুছুন</button>' : '') +
'</div>' +
(cLogs.length === 0
? '<div class="neo-inset muted-center">কোনো ক্র্যাশ বা এরর রিপোর্ট নেই ✓</div>'
: cLogs.slice(0, 10).map(function(cl) {
return '<div class="neo-inset" style="margin-bottom:6px;font-size:12px;">' +
'<div class="row-between"><strong>' + FS.esc(cl.source || 'runtime') + '</strong><span class="muted">v' + FS.esc(cl.app_version || '') + ' • ' + FS.formatDateBn(cl.ts) + '</span></div>' +
'<div style="color:var(--accent);margin-top:2px;">' + FS.esc(cl.message) + '</div>' +
'</div>';
}).join('')) +
'</div>';
})();
if (document.getElementById('btn-sa-keepwarm')) {
document.getElementById('btn-sa-keepwarm').onclick = async function() {
var curKw = !!(data && data.server_health && data.server_health.keep_warm_active);
var r = await FS.Api.call('admin_toggle_keep_warm', { enable: !curKw });
FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
if (r.ok) FS.AppAdmin.render(document.getElementById('view-app-admin'), true);
};
}
if (document.getElementById('btn-sa-clear-crash')) {
document.getElementById('btn-sa-clear-crash').onclick = async function() {
var r = await FS.Api.call('admin_crash_logs_clear', {});
FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
if (r.ok) FS.AppAdmin.render(document.getElementById('view-app-admin'), true);
};
}
document.getElementById('btn-sa-fixer').onclick = async function() {
var btnFix = document.getElementById('btn-sa-fixer');
var out = document.getElementById('sa-tool-out');
btnFix.disabled = true;
var offset = 0, totFixed = 0, totPer = 0, totPruned = 0, pingKb = 0, lastMsg = '';
while (true) {
out.textContent = 'ব্যাচ স্ক্যান ও ফিক্স চলছে (সমিতি #' + FS.toBn(offset + 1) + ' থেকে)...';
var r = await FS.Api.call('admin_sheet_fixer', { offset: offset, limit: 10 });
if (!r || !r.ok) {
out.innerHTML = '<span class="badge badge-coral">' + FS.esc((r && r.error) || 'ব্যর্থ') + '</span>';
btnFix.disabled = false;
return;
}
totFixed += Number(r.fixed_somities || 0);
totPer += Number(r.fixed_ledger_periods || 0);
if (offset === 0) {
totPruned = Number(r.pruned_ping_keys || 0);
pingKb = Number(r.ping_storage_kb || 0);
}
lastMsg = r.message || '';
if (!r.has_more || Number(r.next_offset || 0) <= offset) break;
offset = Number(r.next_offset);
}
btnFix.disabled = false;
out.innerHTML = '<span class="badge badge-green">' + FS.esc(lastMsg) + ' (মোট ফিক্স: ' + FS.toBn(totFixed) + ', পিরিয়ড: ' + FS.toBn(totPer) + ', ক্লিন পিং: ' + FS.toBn(totPruned) + ', প্রপার্টিজ: ' + FS.toBn(pingKb) + ' KB)</span>';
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
if (res.ok) FS.AppAdmin.render(document.getElementById('view-app-admin'), true);
else btn.disabled = false;
};
});
}
function renderRestoresTab(slot, data) {
var list = data.restore_requests || [];
if (!list.length) {
slot.innerHTML = '<div class="neo-card muted-center">এখনো কোনো সমিতি থেকে ব্যাকআপ রিস্টোরের আবেদন আসেনি।</div>';
return;
}
slot.innerHTML =
'<div class="neo-card" style="padding:12px 14px;">' +
'<strong>ব্যাকআপ রিস্টোর অনুমোদন কিউ (' + FS.toBn(list.length) + ')</strong>' +
'<div class="muted">আপনি অনুমোদন চাপলেই বর্তমান ডেটার সেফটি কপি রেখে নির্বাচিত ব্যাকআপ রিস্টোর হবে।</div>' +
'</div>' +
list.map(function(r) {
var bCls = r.status === 'pending' ? 'badge-coral' : (r.status === 'approved' ? 'badge-green' : '');
var bTxt = r.status === 'pending' ? 'পেন্ডিং' : (r.status === 'approved' ? 'রিস্টোর সম্পন্ন ✓' : 'বাতিল');
return '<div class="neo-card">' +
'<div class="row-between" style="align-items:flex-start;">' +
'<div>' +
'<div style="font-weight:700;font-size:15px;">' + FS.esc(r.somity_name) + '</div>' +
'<div class="muted">আবেদনকারী: ' + FS.esc(r.requester_name) + ' (' + FS.toBn(r.requester_phone) + ')</div>' +
'<div class="muted">ফাইল: <strong>' + FS.esc(r.file_name) + '</strong> • ' + FS.formatDateBn(r.created_at) + '</div>' +
(r.reason ? '<div class="muted" style="margin-top:3px;">কারণ: ' + FS.esc(r.reason) + '</div>' : '') +
'</div>' +
'<span class="badge ' + bCls + '">' + bTxt + '</span>' +
'</div>' +
(r.status === 'pending'
? '<div class="row-gap" style="margin-top:10px;justify-content:flex-end;">' +
'<button class="btn btn-sm btn-green" data-rst-dec="approve" data-rst-id="' + FS.esc(r.req_id) + '">অনুমোদন ও রিস্টোর</button>' +
'<button class="btn btn-sm btn-danger" data-rst-dec="reject" data-rst-id="' + FS.esc(r.req_id) + '">বাতিল</button>' +
'</div>'
: '') +
'</div>';
}).join('');
slot.querySelectorAll('[data-rst-dec]').forEach(function(btn) {
btn.onclick = async function() {
var dec = btn.getAttribute('data-rst-dec');
var id = btn.getAttribute('data-rst-id');
btn.disabled = true;
if (dec === 'approve') FS.UI.toast('সেফটি কপি সংরক্ষণ ও ব্যাকআপ রিস্টোর হচ্ছে...');
var res = await FS.Api.call('admin_restore_review', { req_id: id, decision: dec });
FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
if (res.ok) FS.AppAdmin.render(document.getElementById('view-app-admin'), true);
else btn.disabled = false;
};
});
}
function renderQuotasTab(slot, data) {
var list = data.quota_requests || [];
if (!list.length) {
slot.innerHTML = '<div class="neo-card muted-center">নতুন সমিতি খোলার কোনো কোটা আবেদন এখনো আসেনি।</div>';
return;
}
slot.innerHTML =
'<div class="neo-card" style="padding:12px 14px;">' +
'<strong>নতুন সমিতি খোলার অনুমতি আবেদন (' + FS.toBn(list.length) + ')</strong>' +
'<div class="muted">অনুমোদন দিলে ওই ইউজারের জন্য +১ নতুন সমিতি খোলার বাটন ওপেন হবে। বাতিল করলে তিনি আবার আবেদন করতে পারবেন।</div>' +
'</div>' +
list.map(function(q) {
var bCls = q.status === 'pending' ? 'badge-coral' : (q.status === 'approved' ? 'badge-green' : '');
var bTxt = q.status === 'pending' ? 'পেন্ডিং' : (q.status === 'approved' ? 'অনুমোদিত (+১) ✓' : 'বাতিল');
return '<div class="neo-card">' +
'<div class="row-between" style="align-items:flex-start;">' +
'<div>' +
'<div style="font-weight:700;font-size:15px;">' + FS.esc(q.name) + '</div>' +
'<div class="muted">' + FS.toBn(q.phone) + ' • বর্তমান সমিতি: ' + FS.toBn(q.owned_count) + 'টি • ' + FS.formatDateBn(q.created_at) + '</div>' +
'<div class="muted" style="margin-top:4px;">কারণ: ' + FS.esc(q.reason || '-') + '</div>' +
(q.admin_note ? '<div class="muted" style="margin-top:3px;">নোট: ' + FS.esc(q.admin_note) + '</div>' : '') +
'</div>' +
'<span class="badge ' + bCls + '">' + bTxt + '</span>' +
'</div>' +
(q.status === 'pending'
? '<div class="row-gap" style="margin-top:10px;justify-content:flex-end;">' +
'<button class="btn btn-sm btn-green" data-qta-dec="approve" data-qta-id="' + FS.esc(q.req_id) + '">অনুমোদন (+১ স্লট)</button>' +
'<button class="btn btn-sm btn-danger" data-qta-dec="reject" data-qta-id="' + FS.esc(q.req_id) + '">বাতিল</button>' +
'</div>'
: '') +
'</div>';
}).join('');
slot.querySelectorAll('[data-qta-dec]').forEach(function(btn) {
btn.onclick = async function() {
var dec = btn.getAttribute('data-qta-dec');
var id = btn.getAttribute('data-qta-id');
btn.disabled = true;
var res = await FS.Api.call('admin_quota_review', { req_id: id, decision: dec });
FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
if (res.ok) FS.AppAdmin.render(document.getElementById('view-app-admin'), true);
else btn.disabled = false;
};
});
}
function renderPhoneChangesTab(slot, data) {
var list = data.phone_change_requests || [];
if (!list.length) {
slot.innerHTML = '<div class="neo-card muted-center">মোবাইল নম্বর পরিবর্তনের কোনো আবেদন এখনো আসেনি।</div>';
return;
}
slot.innerHTML =
'<div class="neo-card" style="padding:12px 14px;">' +
'<strong>মোবাইল নম্বর মাইগ্রেশন আবেদন (' + FS.toBn(list.length) + ')</strong>' +
'<div class="muted">অনুমোদন দিলে মাস্টার অ্যাকাউন্ট ও সব সমিতিতে ইউজারের নম্বর নিরাপদে আপডেট হয়ে যাবে।</div>' +
'</div>' +
list.map(function(p) {
var bCls = p.status === 'pending' ? 'badge-coral' : (p.status === 'approved' ? 'badge-green' : '');
var bTxt = p.status === 'pending' ? 'পেন্ডিং' : (p.status === 'approved' ? 'মাইগ্রেট সম্পন্ন ✓' : 'বাতিল');
return '<div class="neo-card">' +
'<div class="row-between" style="align-items:flex-start;">' +
'<div>' +
'<div style="font-weight:700;font-size:15px;">' + FS.esc(p.user_name) + '</div>' +
'<div class="muted">' + FS.toBn(p.old_phone) + ' → <strong>' + FS.toBn(p.new_phone) + '</strong> • ' + FS.formatDateBn(p.created_at) + '</div>' +
'<div class="muted" style="margin-top:4px;">কারণ: ' + FS.esc(p.reason || '-') + '</div>' +
(p.admin_note ? '<div class="muted" style="margin-top:2px;">নোট: ' + FS.esc(p.admin_note) + '</div>' : '') +
'</div>' +
'<span class="badge ' + bCls + '">' + bTxt + '</span>' +
'</div>' +
(p.status === 'pending'
? '<div class="row-gap" style="margin-top:10px;justify-content:flex-end;">' +
'<button class="btn btn-sm btn-green" data-phm-dec="approve" data-phm-id="' + FS.esc(p.req_id) + '">অনুমোদন ও মাইগ্রেট</button>' +
'<button class="btn btn-sm btn-danger" data-phm-dec="reject" data-phm-id="' + FS.esc(p.req_id) + '">বাতিল</button>' +
'</div>'
: '') +
'</div>';
}).join('');
slot.querySelectorAll('[data-phm-dec]').forEach(function(btn) {
btn.onclick = async function() {
var dec = btn.getAttribute('data-phm-dec');
var id = btn.getAttribute('data-phm-id');
btn.disabled = true;
var res = await FS.Api.call('admin_phone_change_review', { req_id: id, decision: dec });
FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
if (res.ok) FS.AppAdmin.render(document.getElementById('view-app-admin'), true);
else btn.disabled = false;
};
});
}
})(window);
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
id: 'bulk_collect', icon: 'check', title: 'বাল্ক কিস্তি আদায় (মিটিং)',
sub: 'এক স্ক্রিনে সবার কিস্তি টিক দিয়ে একসাথে এন্ট্রি', badge: unpaidCount > 0 ? FS.toBn(unpaidCount) + ' বাকি' : '',
show: FS.hasPerm(state, 'can_collect'),
run: function() { FS.Ledger.openBulkCollectModal(state); }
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
sub: '৮-স্লট স্মার্ট ব্যাকআপ ও অনুমোদনভিত্তিক রিস্টোর', badge: pendingSync > 0 ? FS.toBn(pendingSync) + ' পেন্ডিং' : '',
show: isOwner || (FS.Auth && FS.Auth.isAppAdmin()),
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
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
var KIND_LABELS = {
investment: 'সাধারণ বিনিয়োগ',
bank_fdr: 'ব্যাংক FDR',
land: 'জমি / সম্পদ'
};
function computeDueCountdown(dueDay) {
var dDay = Math.max(1, Math.min(28, Number(dueDay || 10)));
var now = new Date();
var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
var target = new Date(now.getFullYear(), now.getMonth(), dDay);
if (today.getTime() > target.getTime()) {
target = new Date(now.getFullYear(), now.getMonth() + 1, dDay);
}
var diffDays = Math.max(0, Math.round((target.getTime() - today.getTime()) / 86400000));
var bnMonths = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
var dateLabel = FS.toBn(dDay) + ' ' + bnMonths[target.getMonth()];
return { dueDay: dDay, daysLeft: diffDays, dateLabel: dateLabel, isToday: diffDays === 0 };
}
function computeExtended(state, c) {
var st = (state && state.settings) || {};
var activeMems = c.activeMembers || [];
var totalShares = 0;
activeMems.forEach(function(m) {
var sh = (m.shares !== undefined && m.shares !== '') ? Math.max(0, Number(m.shares)) : 1;
if (sh === 0) return;
var ms = FS.SmartPay ? FS.SmartPay.computeMemberStatus(state, m) : { effectiveShares: sh };
totalShares += Math.max(0, Number(ms.effectiveShares !== undefined ? ms.effectiveShares : sh));
});
var totalPrincipalAll = Math.max(0, Number(c.totalSavings || 0));
var profitPerShare = totalShares > 0 ? Math.round(c.netProfit / totalShares) : 0;
var profitPerLakh = totalPrincipalAll > 0 ? Math.round((c.netProfit / totalPrincipalAll) * 100000) : 0;
var aSum = FS.BankInvest ? FS.BankInvest.computeAssetSummary(state) : { invTotal: 0, fdrTotal: 0, landPaidTotal: 0, landMarketTotal: 0, totalInvested: 0, actualProfit: 0 };
var banks = (state.bank_accounts || []).filter(function(b) { return b.status !== 'closed'; });
var bMap = FS.BankInvest ? FS.BankInvest.computeBankBalances(state) : {};
var totalBankAccountsBal = banks.reduce(function(acc, b) { return acc + Number(bMap[b.bank_id] || 0); }, 0);
var assetSalePL = 0;
var sectorMap = {};
var activeAssets = [];
(state.assets || []).forEach(function(a) {
var meta = FS.safeJson ? FS.safeJson(a.meta_json, {}) : {};
if (Array.isArray(meta.sales)) {
meta.sales.forEach(function(s) { assetSalePL += Number(s.profit_loss || 0); });
}
if (String(a.status) !== 'active') return;
var paid = Number(a.paid_amount !== undefined && a.paid_amount !== '' ? a.paid_amount : (a.principal || 0));
activeAssets.push({ asset: a, paid: Math.round(paid) });
var key = String(a.sector || KIND_LABELS[a.kind] || 'অন্যান্য বিনিয়োগ');
if (!sectorMap[key]) sectorMap[key] = { sector: key, kind: a.kind, count: 0, amount: 0, profit: 0 };
sectorMap[key].count++;
sectorMap[key].amount += Math.round(paid);
sectorMap[key].profit += Math.round(Number(a.actual_profit || 0));
});
var sectorList = Object.keys(sectorMap).map(function(k) { return sectorMap[k]; })
.sort(function(a, b) { return b.amount - a.amount; });
var totalInvestDisplay = Math.max(c.assetNetInvested, aSum.totalInvested);
var totalIncome = Math.round(Number(c.totalOfficeIn || 0) + Number(c.totalInvestProfit || 0) + Number(c.totalFines || 0));
var totalExpense = Math.round(Number(c.totalOfficeOut || 0) + Number(c.totalInvestLoss || 0));
var totalArrears = (c.defaulters || []).reduce(function(acc, d) { return acc + Number(d.due || 0); }, 0);
var countdown = computeDueCountdown(st.due_day || 10);
return {
totalShares: Number(totalShares.toFixed(2)),
profitPerShare: profitPerShare,
profitPerLakh: profitPerLakh,
aSum: aSum,
banks: banks,
bMap: bMap,
totalBankAccountsBal: Math.round(totalBankAccountsBal),
assetSalePL: Math.round(assetSalePL),
landCapitalSpent: aSum.landPaidTotal,
sectorList: sectorList,
activeAssets: activeAssets,
totalInvestDisplay: Math.round(totalInvestDisplay),
totalIncome: totalIncome,
totalExpense: totalExpense,
totalArrears: Math.round(totalArrears),
countdown: countdown
};
}
function renderHeroKpisHtml(c, ext) {
return '<div class="kpi-grid-4">' +
'<div class="kpi-hero kpi-green">' +
'<small>মোট সম্পদ (তহবিল)</small>' +
'<strong>' + FS.taka(c.totalFund) + '</strong>' +
'<span>নগদ + বিনিয়োগ + ঋণ পাওনা</span>' +
'</div>' +
'<div class="kpi-hero kpi-blue">' +
'<small>নগদ + ৪ ওয়ালেট</small>' +
'<strong>' + FS.taka(c.liquidTotal) + '</strong>' +
'<span>নগদ, বিকাশ, নগদ অ্যাপ, ব্যাংক</span>' +
'</div>' +
'<div class="kpi-hero kpi-purple">' +
'<small>মোট বিনিয়োগ</small>' +
'<strong>' + FS.taka(ext.totalInvestDisplay) + '</strong>' +
'<span>প্রকল্প + FDR + জমি</span>' +
'</div>' +
'<div class="kpi-hero kpi-gold">' +
'<small>বণ্টনযোগ্য নিট লাভ</small>' +
'<strong>' + FS.taka(c.netProfit) + '</strong>' +
'<span>প্রতি শেয়ারে: ' + (ext.totalShares > 0 ? FS.taka(ext.profitPerShare) : '—') + '</span>' +
'</div>' +
'</div>';
}
function renderMemberCountdownAndFinanceHtml(state, myMem, c, ext) {
if (!myMem) return '';
var isZeroShare = myMem.shares !== undefined && myMem.shares !== '' && Number(myMem.shares) === 0;
var ms = (!isZeroShare && FS.SmartPay) ? FS.SmartPay.computeMemberStatus(state, myMem) : null;
var myPrin = Math.round(c.memberPrincipal[myMem.member_id] || 0);
var myDiv = Math.round(c.memberDividend[myMem.member_id] || 0);
var myShares = isZeroShare ? 0 : (ms ? Number(ms.effectiveShares || myMem.shares || 1) : Number(myMem.shares || 1));
var myEstDiv = myShares > 0 ? Math.max(0, Math.round(myShares * ext.profitPerShare)) : 0;
var myGrandTotal = myPrin + myDiv;
var cd = ext.countdown;
var cdHtml = '';
if (!isZeroShare && ms) {
var daysTxt = cd.isToday ? 'আজই শেষ দিন!' : ('আর ' + FS.toBn(cd.daysLeft) + ' দিন বাকি');
cdHtml = '<div class="countdown-strip">' +
'<div>' +
'<div style="font-weight:700;font-size:13px;">আগামী কিস্তির শেষ তারিখ: ' + FS.esc(cd.dateLabel) + '</div>' +
'<div class="muted" style="font-size:11.5px;">' + daysTxt + ' • মাসিক হার: <strong>' + FS.taka(ms.currentRate) + '</strong>' + (ms.dueAmount > 0 ? (' • বকেয়া: <strong style="color:var(--accent);">' + FS.taka(ms.dueAmount) + '</strong>') : ' • হালনাগাদ ✓') + '</div>' +
'</div>' +
'<button id="hm-countdown-pay" class="btn btn-sm btn-coral" style="white-space:nowrap;">কিস্তি পাঠান</button>' +
'</div>';
}
var finCardHtml = '<div class="neo-card" style="padding:13px;">' +
'<div class="row-between" style="margin-bottom:8px;">' +
'<div><strong>আমার ব্যক্তিগত আর্থিক সারাংশ</strong><div class="muted">' + FS.esc(myMem.name) + ' • #' + FS.esc(FS.padMemberNo(myMem.member_no)) + '</div></div>' +
(isZeroShare ? '<span class="badge badge-blue">ম্যানেজার (০ শেয়ার)</span>' : '<span class="badge badge-green">শেয়ার: ' + FS.toBn(myShares) + '</span>') +
'</div>' +
'<div class="home-hub-tiles" style="margin-top:6px;">' +
'<div class="home-hub-tile"><small>আমার মূল জমা</small><b style="color:var(--accent-blue);">' + FS.taka(myPrin) + '</b></div>' +
'<div class="home-hub-tile"><small>সর্বমোট পাওনা (জমা+লভ্যাংশ)</small><b style="color:var(--accent-green);">' + FS.taka(myGrandTotal) + '</b></div>' +
'<div class="home-hub-tile"><small>শেয়ার প্রতি সম্ভাব্য লাভ</small><b>' + (ext.totalShares > 0 ? FS.taka(ext.profitPerShare) : '—') + '</b></div>' +
'<div class="home-hub-tile"><small>আমার সম্ভাব্য লভ্যাংশ</small><b style="color:#D97706;">' + (myDiv > 0 ? (FS.taka(myDiv) + ' (বণ্টিত)') : FS.taka(myEstDiv)) + '</b></div>' +
'</div>' +
(ms
? '<div class="home-hub-line"><span class="muted">পরিশোধিত মাস</span><strong>' + FS.esc(ms.paidThroughLabel) + '</strong></div>' +
'<div class="home-hub-line"><span class="muted">বকেয়া / অগ্রিম অবস্থান</span><strong style="color:' + (ms.dueAmount > 0 ? 'var(--accent)' : 'var(--accent-green)') + ';">' +
(ms.dueAmount > 0 ? ('বকেয়া ' + FS.taka(ms.dueAmount) + ' (' + FS.toBn(ms.dueMonths) + ' মাস)') : (ms.advanceAmount > 0 ? ('অগ্রিম ' + FS.taka(ms.advanceAmount) + ' (' + FS.toBn(ms.advanceMonths) + ' মাস)') : 'হালনাগাদ ✓')) +
'</strong></div>'
: '') +
'</div>';
return cdHtml + finCardHtml;
}
function renderFiveHubsHtml(state, c, ext, showAdminFeatures) {
var bankRowsHtml = showAdminFeatures && ext.banks.length
? ext.banks.slice(0, 6).map(function(b) {
return '<div class="home-hub-line"><span>' + FS.esc(b.bank_name) + (b.acct_last4 ? (' (..' + FS.esc(b.acct_last4) + ')') : '') + '</span><strong>' + FS.taka(ext.bMap[b.bank_id] || 0) + '</strong></div>';
}).join('')
: '';
return '' +
'<details class="home-hub">' +
'<summary><span class="home-hub-bar" style="background:#2EA3F2;"></span><span class="home-hub-title"><b>ব্যাংক ও নগদ (৪ ওয়ালেট)</b><small>হাতে নগদ + বিকাশ + নগদ অ্যাপ + ব্যাংক</small></span><span class="home-hub-val">' + FS.taka(c.liquidTotal) + '</span></summary>' +
'<div class="home-hub-body">' +
'<div class="home-hub-tiles">' +
'<div class="home-hub-tile"><small>হাতে নগদ</small><b>' + FS.taka(c.wallets.cash) + '</b></div>' +
'<div class="home-hub-tile"><small>ব্যাংক ওয়ালেট</small><b>' + FS.taka(c.wallets.bank) + '</b></div>' +
'<div class="home-hub-tile"><small>বিকাশ</small><b>' + FS.taka(c.wallets.bkash) + '</b></div>' +
'<div class="home-hub-tile"><small>নগদ অ্যাপ</small><b>' + FS.taka(c.wallets.nagad) + '</b></div>' +
'</div>' +
bankRowsHtml +
(showAdminFeatures
? '<div class="home-hub-actions"><button class="btn btn-sm btn-blue" data-hub-nav="bank">ব্যাংক হিসাব ও লেনদেন</button><button class="btn btn-sm btn-gold" data-hub-nav="reports">রিপোর্ট কেন্দ্র</button></div>'
: '') +
'</div>' +
'</details>' +
'<details class="home-hub">' +
'<summary><span class="home-hub-bar" style="background:#7C3AED;"></span><span class="home-hub-title"><b>বিনিয়োগ — সব এক জায়গায়</b><small>সাধারণ বিনিয়োগ + FDR + জমি</small></span><span class="home-hub-val">' + FS.taka(ext.totalInvestDisplay) + '</span></summary>' +
'<div class="home-hub-body">' +
'<div class="home-hub-tiles">' +
'<div class="home-hub-tile"><small>সাধারণ বিনিয়োগ</small><b>' + FS.taka(ext.aSum.invTotal) + '</b></div>' +
'<div class="home-hub-tile"><small>সক্রিয় FDR</small><b>' + FS.taka(ext.aSum.fdrTotal) + '</b></div>' +
'<div class="home-hub-tile"><small>জমিতে পরিশোধিত</small><b>' + FS.taka(ext.aSum.landPaidTotal) + '</b></div>' +
'<div class="home-hub-tile"><small>ঋণ পাওনা</small><b>' + FS.taka(c.totalLoansReceivable) + '</b></div>' +
'</div>' +
(showAdminFeatures
? '<div class="home-hub-actions"><button class="btn btn-sm btn-blue" data-hub-nav="invest">বিনিয়োগ ও বিক্রয়</button><button class="btn btn-sm" data-hub-nav="bank">ব্যাংক / FDR</button><button class="btn btn-sm" data-hub-nav="loans">ঋণ / হাওলাত</button></div>'
: '') +
'</div>' +
'</details>' +
'<details class="home-hub">' +
'<summary><span class="home-hub-bar" style="background:#D97706;"></span><span class="home-hub-title"><b>লাভ-ক্ষতির হিসাব (এ পর্যন্ত)</b><small>আয় − খরচ = নিট লাভ • শেয়ার প্রতি লাভ</small></span><span class="home-hub-val" style="color:var(--accent-green);">' + FS.taka(c.netProfit) + '</span></summary>' +
'<div class="home-hub-body">' +
'<div class="home-hub-tiles">' +
'<div class="home-hub-tile"><small>বিনিয়োগ থেকে লাভ</small><b style="color:var(--accent-green);">' + FS.taka(c.totalInvestProfit) + '</b></div>' +
'<div class="home-hub-tile"><small>অন্যান্য আয় ও জরিমানা</small><b>' + FS.taka(c.totalOfficeIn + c.totalFines) + '</b></div>' +
'<div class="home-hub-tile"><small>মোট খরচ ও ক্ষতি</small><b style="color:var(--accent);">' + FS.taka(ext.totalExpense) + '</b></div>' +
'<div class="home-hub-tile"><small>নিট বণ্টনযোগ্য লাভ</small><b style="color:var(--accent-green);">' + FS.taka(c.netProfit) + '</b></div>' +
'</div>' +
'<div class="home-hub-line"><span>শেয়ার প্রতি লাভ (' + FS.toBn(ext.totalShares) + ' শেয়ার)</span><strong style="color:var(--accent-green);">' + (ext.totalShares > 0 ? FS.taka(ext.profitPerShare) : '—') + '</strong></div>' +
'<div class="home-hub-line"><span>প্রতি ১ লক্ষ টাকা জমায় লাভ</span><strong style="color:var(--accent-blue);">' + (c.totalSavings > 0 ? FS.taka(ext.profitPerLakh) : '—') + '</strong></div>' +
'<div class="home-hub-line"><span>সম্পদ বিক্রয়ে লাভ/ক্ষতি (ধরা আছে)</span><strong>' + FS.taka(ext.assetSalePL) + '</strong></div>' +
'<div class="home-hub-line"><span>জমিতে মূলধনী ব্যয় (লাভ থেকে বাদ নয়)</span><strong>' + FS.taka(ext.landCapitalSpent) + '</strong></div>' +
(showAdminFeatures
? '<div class="home-hub-actions"><button class="btn btn-sm btn-gold" data-hub-nav="audit">লভ্যাংশ বণ্টন</button><button class="btn btn-sm btn-green" data-hub-nav="income">+ আয়</button><button class="btn btn-sm btn-danger" data-hub-nav="expense">− খরচ</button></div>'
: '') +
'</div>' +
'</details>' +
'<details class="home-hub">' +
'<summary><span class="home-hub-bar" style="background:#10B981;"></span><span class="home-hub-title"><b>সদস্য ও কিস্তি (' + FS.toBn(c.period) + ')</b><small>সদস্য, মাসিক আদায় ও বকেয়া</small></span><span class="home-hub-val">' + FS.taka(c.totalSavings) + '</span></summary>' +
'<div class="home-hub-body">' +
'<div class="home-hub-tiles">' +
'<div class="home-hub-tile"><small>সক্রিয় সদস্য</small><b>' + FS.toBn(c.activeMembers.length) + ' জন</b></div>' +
'<div class="home-hub-tile"><small>মোট শেয়ার</small><b>' + FS.toBn(ext.totalShares) + ' টি</b></div>' +
'<div class="home-hub-tile"><small>চলতি মাসে আদায়</small><b style="color:var(--accent-green);">' + FS.taka(c.collectedMonthly) + '</b></div>' +
'<div class="home-hub-tile"><small>' + (showAdminFeatures ? 'চলতি বকেয়া' : 'পরিশোধিত / বাকি') + '</small><b style="color:var(--accent);">' + (showAdminFeatures ? FS.taka(ext.totalArrears) : (FS.toBn(c.paidCount) + ' / ' + FS.toBn(c.unpaidCount) + ' জন')) + '</b></div>' +
'</div>' +
(showAdminFeatures
? '<div class="home-hub-actions"><button class="btn btn-sm btn-coral" data-hub-nav="collect">+ নতুন জমা</button><button class="btn btn-sm btn-blue" data-hub-nav="members">সদস্য তালিকা</button><button class="btn btn-sm" data-hub-nav="policy">নীতিমালা ও জরিমানা</button></div>'
: '<div class="home-hub-actions"><button class="btn btn-sm btn-coral" data-hub-nav="self_pay">কিস্তি পাঠান</button><button class="btn btn-sm btn-blue" data-hub-nav="my_passbook">আমার পাসবই</button></div>') +
'</div>' +
'</details>' +
'<details class="home-hub">' +
'<summary><span class="home-hub-bar" style="background:#FA5238;"></span><span class="home-hub-title"><b>ঋণ / হাওলাত (' + FS.toBn(c.activeLoansCount) + 'টি চলমান)</b><small>সমিতির পাওনা ও সমিতির দেনা</small></span><span class="home-hub-val">' + FS.taka(c.totalLoansReceivable) + '</span></summary>' +
'<div class="home-hub-body">' +
'<div class="home-hub-tiles">' +
'<div class="home-hub-tile"><small>সমিতির পাওনা (Given)</small><b style="color:var(--accent-blue);">' + FS.taka(c.totalLoansReceivable) + '</b></div>' +
'<div class="home-hub-tile"><small>সমিতির দেনা (Taken)</small><b style="color:var(--accent);">' + FS.taka(c.totalLoansPayable) + '</b></div>' +
'</div>' +
'<div class="home-hub-actions">' +
(showAdminFeatures
? '<button class="btn btn-sm btn-blue" data-hub-nav="loans">ঋণ ও হাওলাত ব্যবস্থাপনা</button>'
: '<button class="btn btn-sm btn-coral" data-hub-nav="my_loans">আমার ঋণ ও আবেদন</button>') +
'</div>' +
'</div>' +
'</details>';
}
function renderInvestmentSectorCardHtml(ext, showAdminFeatures) {
var rows = ext.sectorList || [];
return '<div class="neo-card">' +
'<div class="row-between" style="margin-bottom:8px;">' +
'<div><strong>সমিতির বর্তমান বিনিয়োগের খাত</strong><div class="muted">কোন খাতে কত টাকা বিনিয়োগ আছে (লাইভ)</div></div>' +
'<span class="badge badge-blue">' + FS.taka(ext.aSum.totalInvested) + '</span>' +
'</div>' +
(rows.length === 0
? '<div class="neo-inset muted-center">এখনো কোনো সক্রিয় বিনিয়োগ, FDR বা জমি যুক্ত হয়নি।</div>'
: rows.map(function(s) {
return '<div class="home-hub-line">' +
'<div><strong>' + FS.esc(s.sector) + '</strong> <span class="muted">(' + FS.toBn(s.count) + 'টি)</span>' +
(s.profit !== 0 ? '<div class="muted" style="font-size:11px;">প্রকৃত লাভ/ক্ষতি: ' + FS.taka(s.profit) + '</div>' : '') + '</div>' +
'<strong style="color:var(--accent-blue);">' + FS.taka(s.amount) + '</strong>' +
'</div>';
}).join('')) +
(showAdminFeatures
? '<button class="btn btn-sm btn-blue" style="width:100%;margin-top:8px;" data-hub-nav="invest">সব বিনিয়োগ ও জমির বিস্তারিত দেখুন →</button>'
: '') +
'</div>';
}
function renderAllMetricsFoldHtml(state, c, ext, showAdminFeatures) {
var items = [
['সক্রিয় সদস্য', FS.toBn(c.activeMembers.length) + ' জন', '#10B981'],
['সদস্যদের মোট জমা', FS.taka(c.totalSavings), '#2EA3F2'],
['নিট বণ্টনযোগ্য লাভ', FS.taka(c.netProfit), '#D97706'],
['বণ্টিত লভ্যাংশ', FS.taka(c.totalDividend), '#7C3AED'],
[showAdminFeatures ? 'চলতি কিস্তি বকেয়া' : 'বাকি সদস্য', showAdminFeatures ? FS.taka(ext.totalArrears) : (FS.toBn(c.unpaidCount) + ' জন'), '#FA5238'],
['এই মাসে কিস্তি আদায়', FS.taka(c.collectedMonthly), '#10B981'],
['মোট আয় (লাভ+জরিমানা)', FS.taka(ext.totalIncome), '#10B981'],
['মোট খরচ ও ক্ষতি', FS.taka(ext.totalExpense), '#DC2626'],
['মোট বিনিয়োগ', FS.taka(ext.totalInvestDisplay), '#7C3AED'],
['মোট সক্রিয় শেয়ার', FS.toBn(ext.totalShares) + ' টি', '#7C3AED'],
['ব্যাংক ব্যালেন্স', FS.taka(c.wallets.bank), '#2EA3F2'],
['ঋণ পাওনা (Given)', FS.taka(c.totalLoansReceivable), '#2EA3F2'],
['ঋণ দেনা (Taken)', FS.taka(c.totalLoansPayable), '#D97706']
];
return '<details class="neo-fold" style="margin-bottom:12px;">' +
'<summary><span>সব সূচক (১৩টি বিস্তারিত মেট্রিক)</span><span class="muted">দেখুন ▾</span></summary>' +
'<div class="metrics-grid-13">' +
items.map(function(it) {
return '<div class="metric-mini" style="border-top-color:' + it[2] + ';"><small>' + it[0] + '</small><b>' + it[1] + '</b></div>';
}).join('') +
'</div>' +
'</details>';
}
function renderBackupReminderHtml(state) {
var lastBk = Number((state.somity_meta && state.somity_meta.last_backup_at) || 0);
var isOwnerOrSa = state.role === 'owner' || (FS.Auth && FS.Auth.isAppAdmin());
if (!isOwnerOrSa) return '';
var stale = !lastBk || (Date.now() - lastBk) > (7 * 86400000);
return '<div class="glass-card row-between" style="padding:10px 13px;margin-bottom:12px;border-left:4px solid ' + (stale ? '#F59E0B' : '#10B981') + ';">' +
'<div style="font-size:12px;"><strong>' + (lastBk ? ('শেষ ক্লাউড ব্যাকআপ: ' + FS.formatDateBn(lastBk)) : 'এখনো কোনো ক্লাউড ব্যাকআপ নেওয়া হয়নি') + '</strong>' +
'<div class="muted">' + (stale ? 'নিরাপত্তার জন্য এখনই ১-ট্যাপে ব্যাকআপ নিয়ে রাখুন' : 'ড্রাইভে ৮-স্লট স্মার্ট ব্যাকআপ সুরক্ষিত আছে ✓') + '</div></div>' +
'<button id="hm-quick-backup" class="btn btn-sm ' + (stale ? 'btn-gold' : 'btn-green') + '" style="white-space:nowrap;">ব্যাকআপ নিন</button>' +
'</div>';
}
function renderAdminQuickGrid8Html(state, isStaff, isAdmin) {
return '<div class="neo-card" style="padding:13px;">' +
'<div class="row-between" style="margin-bottom:4px;"><strong>দ্রুত কাজ (১ ক্লিকে)</strong><span class="muted">অ্যাডমিন কমান্ড</span></div>' +
'<div class="quick-grid-8">' +
(isStaff ? '<button id="qa-collect" class="btn btn-sm btn-coral">' + FSIcons.svg('plus', 14) + ' কিস্তি / জমা</button>' : '<button id="qa-ledger" class="btn btn-sm btn-blue">হিসাব ও অডিট</button>') +
(isStaff ? '<button id="qa-bulk-collect" class="btn btn-sm btn-green">' + FSIcons.svg('check', 14) + ' বাল্ক আদায়</button>' : '<button id="qa-hub" class="btn btn-sm btn-gold">আমার দায়িত্ব</button>') +
(isAdmin ? '<button id="hm-qa-add-mem" class="btn btn-sm btn-blue">+ সদস্য যোগ</button>' : '<button class="btn btn-sm" data-hub-nav="members">সদস্য তালিকা</button>') +
'<button id="hm-qa-invest" class="btn btn-sm" data-hub-nav="invest">বিনিয়োগ / জমি</button>' +
'<button id="hm-qa-bank" class="btn btn-sm" data-hub-nav="bank">ব্যাংক / FDR</button>' +
'<button id="hm-qa-loan" class="btn btn-sm" data-hub-nav="loans">ঋণ / হাওলাত</button>' +
(isStaff ? '<button id="qa-expense" class="btn btn-sm btn-danger">− খরচ এন্ট্রি</button>' : '<button id="qa-hub" class="btn btn-sm btn-gold">অ্যাডমিন হাব</button>') +
'<button id="hm-qa-report" class="btn btn-sm btn-gold" data-hub-nav="reports">রিপোর্ট কেন্দ্র</button>' +
'</div>' +
'<div class="grid-2" style="gap:7px;margin-top:8px;">' +
'<button id="hm-qa-verify" class="btn btn-sm">রসিদ যাচাই</button>' +
'<button id="hm-qa-calc" class="btn btn-sm">ঋণ ক্যালকুলেটর</button>' +
'</div>' +
(isStaff ? '<button id="qa-hub" class="btn btn-sm" style="width:100%;margin-top:7px;">' + FSIcons.svg('settings', 14) + (state.role === 'owner' ? ' অ্যাডমিন হাব ও ব্যাকআপ' : ' আমার দায়িত্ব হাব') + '</button>' : '') +
'</div>';
}
function bindHubEvents(container, state) {
if (!container) return;
if (document.getElementById('hm-qa-verify') && FS._DayTools) {
document.getElementById('hm-qa-verify').onclick = function() { FS._DayTools.openReceiptVerifierModal(state); };
}
if (document.getElementById('hm-qa-calc') && FS._DayTools) {
document.getElementById('hm-qa-calc').onclick = function() { FS._DayTools.openLoanCalculatorModal(state); };
}
if (document.getElementById('hm-countdown-pay') && FS.SmartPay) {
document.getElementById('hm-countdown-pay').onclick = function() { FS.SmartPay.openSelfPayModal(state); };
}
if (document.getElementById('hm-qa-add-mem')) {
document.getElementById('hm-qa-add-mem').onclick = function() {
FS.MembersPolicy.setSubTab('members');
FS.App.switchTab('somity');
setTimeout(function() {
var b = document.getElementById('btn-add-shadow');
if (b) b.click();
}, 120);
};
}
if (document.getElementById('hm-quick-backup')) {
document.getElementById('hm-quick-backup').onclick = async function() {
var btn = document.getElementById('hm-quick-backup');
btn.disabled = true; btn.textContent = 'হচ্ছে...';
var r = await FS.Api.call('backup_create', { somity_id: FS.App.activeSomityId });
btn.disabled = false; btn.textContent = 'ব্যাকআপ নিন';
FS.UI.toast(r.ok ? (r.message || 'স্মার্ট ব্যাকআপ সম্পন্ন ✓') : (r.error || 'ব্যর্থ'));
if (r.ok) FS.App.refreshActive(true);
};
}
container.querySelectorAll('[data-hub-nav]').forEach(function(btn) {
btn.onclick = function() {
var target = btn.getAttribute('data-hub-nav');
if (target === 'bank') {
if (FS.BankInvest) FS.BankInvest.setSubView('banks');
FS.Ledger.setSubTab('bankinvest'); FS.App.switchTab('ledger');
} else if (target === 'invest') {
if (FS.BankInvest) FS.BankInvest.setSubView('invest');
FS.Ledger.setSubTab('bankinvest'); FS.App.switchTab('ledger');
} else if (target === 'loans') {
FS.Ledger.setSubTab('loans'); FS.App.switchTab('ledger');
} else if (target === 'audit') {
FS.Ledger.setSubTab('audit'); FS.App.switchTab('ledger');
} else if (target === 'collect') {
FS.Ledger.openAddTxModal(state);
} else if (target === 'income') {
FS.Ledger.openAddTxModal(state, '', '', 'office_income');
} else if (target === 'expense') {
FS.Ledger.openAddTxModal(state, '', '', 'office_expense');
} else if (target === 'members') {
FS.MembersPolicy.setSubTab('members'); FS.App.switchTab('somity');
} else if (target === 'policy') {
FS.MembersPolicy.setSubTab('policy'); FS.App.switchTab('somity');
} else if (target === 'reports') {
if (FS.Reports && FS.Reports.openReportCenterModal) FS.Reports.openReportCenterModal(state);
} else if (target === 'self_pay') {
if (FS.SmartPay) FS.SmartPay.openSelfPayModal(state);
} else if (target === 'my_passbook') {
FS.Ledger.setSubTab('my_passbook'); FS.App.switchTab('ledger');
} else if (target === 'my_loans') {
FS.Ledger.setSubTab('my_loans'); FS.App.switchTab('ledger');
}
};
});
}
FS._HomeHubs = {
computeDueCountdown: computeDueCountdown,
computeExtended: computeExtended,
renderHeroKpisHtml: renderHeroKpisHtml,
renderMemberCountdownAndFinanceHtml: renderMemberCountdownAndFinanceHtml,
renderFiveHubsHtml: renderFiveHubsHtml,
renderInvestmentSectorCardHtml: renderInvestmentSectorCardHtml,
renderAllMetricsFoldHtml: renderAllMetricsFoldHtml,
renderBackupReminderHtml: renderBackupReminderHtml,
renderAdminQuickGrid8Html: renderAdminQuickGrid8Html,
bindHubEvents: bindHubEvents
};
})(window);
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
var otherPaidInPeriod = 0;
var hasAnonLedger = false;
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
var totalDividendReinvest = 0;
var totalDividendCash = 0;
var memberDividendCash = {};
var welfareIn = 0;
var welfareOut = 0;
var period = FS.normalizePeriod(targetPeriod || FS.curPeriod());
var todayStr = FS.formatDateBn(Date.now());
var todayCollected = 0;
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
var txPer = FS.normalizePeriod(tx.period);
if (tx.member_id === '__OTHER_MEMBER__') {
hasAnonLedger = true;
if (txPer === period) otherPaidInPeriod += amt;
} else if (tx.member_id) {
memberPrincipal[tx.member_id] = (memberPrincipal[tx.member_id] || 0) + amt;
memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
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
if (tx.member_id === '__OTHER_MEMBER__') { hasAnonLedger = true; } else if (tx.member_id) {
memberPrincipal[tx.member_id] = (memberPrincipal[tx.member_id] || 0) + amt;
memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
}
if (isToday) todayCollected += amt;
} else if (t === 'withdraw') {
wallets[acc] -= amt;
totalSavings -= amt;
if (tx.member_id === '__OTHER_MEMBER__') { hasAnonLedger = true; } else if (tx.member_id) {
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
if (tx.member_id === '__OTHER_MEMBER__') { hasAnonLedger = true; } else if (tx.member_id) {
memberDividend[tx.member_id] = (memberDividend[tx.member_id] || 0) + amt;
memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
}
} else if (t === 'dividend_reinvest') {
totalDividendReinvest += amt;
totalSavings += amt;
if (tx.member_id === '__OTHER_MEMBER__') { hasAnonLedger = true; } else if (tx.member_id) {
memberPrincipal[tx.member_id] = (memberPrincipal[tx.member_id] || 0) + amt;
memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
}
} else if (t === 'dividend_cash') {
wallets[acc] -= amt;
totalDividendCash += amt;
if (tx.member_id === '__OTHER_MEMBER__') { hasAnonLedger = true; } else if (tx.member_id) {
memberDividendCash[tx.member_id] = (memberDividendCash[tx.member_id] || 0) + amt;
}
} else if (t === 'welfare_in') {
wallets[acc] += amt;
welfareIn += amt;
} else if (t === 'welfare_out') {
wallets[acc] -= amt;
welfareOut += amt;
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
var canSeeAllLoans = FS.hasPerm(state, 'can_manage_loans') || FS.hasPerm(state, 'can_view_audit') || FS.hasPerm(state, 'can_collect');
if (!canSeeAllLoans && state.loan_summary) {
activeLoansCount = Number(state.loan_summary.active_count || 0);
totalLoansReceivable = Number(state.loan_summary.total_receivable || 0);
totalLoansPayable = Number(state.loan_summary.total_payable || 0);
}
var liquidTotal = wallets.cash + wallets.bkash + wallets.nagad + wallets.bank;
var loanCashNetOut = totalLoanDisbursed - totalLoanRepaid;
var payableCashNetIn = totalLoanTaken - totalLoanTakenRepaid;
var assetNetInvested = totalAssetInvestOut - totalAssetReturnIn;
var welfareBalance = Math.round(welfareIn - welfareOut);
var netProfit = totalFines + totalOfficeIn + totalInvestProfit - totalOfficeOut - totalInvestLoss - totalDividend - totalDividendReinvest - totalDividendCash;
var assetsSide = Math.round(liquidTotal + loanCashNetOut + assetNetInvested);
var equitySide = Math.round(openingCash + payableCashNetIn + totalSavings + totalDividend + welfareBalance + netProfit);
var doubleEntryDiff = Math.abs(assetsSide - equitySide);
var doubleEntryOk = doubleEntryDiff === 0;
var totalFund = Math.round(liquidTotal + totalLoansReceivable + Math.max(0, assetNetInvested));
var activeMembers = (state.members || []).filter(function(m) { return m.status === 'active'; });
var instAmt = Number((state.settings || {}).installment_amount || 500);
var shareholderMembers = activeMembers.filter(function(m) {
return m.shares === undefined || m.shares === '' || Number(m.shares) > 0;
});
var expectedMonthly = shareholderMembers.reduce(function(acc, m) {
var r = FS.SmartPay ? FS.SmartPay.getRateForMonth(state, m, period) : (Math.max(1, Number(m.shares || 1)) * instAmt);
return acc + r;
}, 0);
var collectedMonthly = 0;
var defaulters = [];
var paidMembers = [];
shareholderMembers.forEach(function(m) {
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
if (hasAnonLedger && otherPaidInPeriod > 0) {
collectedMonthly = Math.min(expectedMonthly, collectedMonthly + otherPaidInPeriod);
}
var paidCount = paidMembers.length;
var unpaidCount = defaulters.length;
if (hasAnonLedger && state.public_period_stats && state.public_period_stats.period === period) {
paidCount = Number(state.public_period_stats.paid_count || 0);
unpaidCount = Number(state.public_period_stats.unpaid_count || 0);
}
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
totalDividendReinvest: Math.round(totalDividendReinvest),
totalDividendCash: Math.round(totalDividendCash),
memberDividendCash: memberDividendCash,
welfareIn: Math.round(welfareIn),
welfareOut: Math.round(welfareOut),
welfareBalance: welfareBalance,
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
paidCount: paidCount,
unpaidCount: unpaidCount,
hasAnonLedger: hasAnonLedger,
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
var ext = FS._HomeHubs ? FS._HomeHubs.computeExtended(state, c) : null;
var mySavings = myMem ? (c.memberSavings[myMem.member_id] || 0) : 0;
var isStaff = FS.hasPerm(state, 'can_collect');
var isAdmin = FS.hasPerm(state, 'can_approve_members');
var isHubUser = state.role !== 'member';
var isMemberView = FS.isMemberViewActive(state);
var showAdminFeatures = isHubUser && !isMemberView;
var isPro = FS.getUiMode() === 'pro';
var pinned = (state.chat || []).filter(function(m) { return m.is_pinned === 'yes'; }).slice(-1)[0];
var latestPolVer = (state.policies || []).length || 1;
var myAck = (state.policy_acks || []).some(function(a) { return a.user_id === myUid && Number(a.policy_version) === latestPolVer; });
var html = '';
if (FS.Launcher && typeof FS.Launcher.renderPendingInvitesHtml === 'function') {
html += FS.Launcher.renderPendingInvitesHtml(session && session.pending_invites);
}
var somMeta = state.somity_meta || {};
if (somMeta.somity_notice) {
html += '<div class="glass-card" style="border-left:4px solid var(--accent-blue);padding:11px 14px;margin-bottom:10px;">' +
'<span class="badge badge-blue">অ্যাপ অ্যাডমিন বার্তা</span>' +
'<div style="margin-top:5px;font-weight:700;font-size:13px;">' + FS.esc(somMeta.somity_notice) + '</div>' +
'</div>';
}
if (showAdminFeatures && somMeta.expiry_date) {
var expTs = Date.parse(somMeta.expiry_date + 'T23:59:59');
if (!isNaN(expTs)) {
var daysLeft = Math.ceil((expTs - Date.now()) / 86400000);
if (daysLeft <= 7) {
html += '<div class="glass-card" style="border-left:4px solid #DC2626;padding:11px 14px;margin-bottom:10px;">' +
'<span class="badge badge-coral">' + (daysLeft < 0 ? 'মেয়াদ উত্তীর্ণ' : 'মেয়াদ রিমাইন্ডার') + '</span>' +
'<div style="margin-top:4px;font-size:12.5px;">' +
(daysLeft < 0
? ('আপনার সমিতির প্ল্যানের মেয়াদ ' + FS.esc(somMeta.expiry_date) + ' তারিখে শেষ হয়েছে। নবায়নের জন্য অ্যাপ অ্যাডমিনের সাথে যোগাযোগ করুন।')
: ('প্ল্যানের মেয়াদ শেষ হতে আর ' + FS.toBn(Math.max(0, daysLeft)) + ' দিন বাকি (' + FS.esc(somMeta.expiry_date) + ')।')) +
'</div>' +
'</div>';
}
}
}
if (pinned) {
var pinText = String(pinned.text || '');
if (isMemberView || state.role === 'member') {
pinText = pinText.replace(/\s*ইনভাইট\s*কোড\s*[:：]\s*FS-[A-Z0-9-]+\.?/gi, '').trim();
}
if (pinText) {
html += '<div class="glass-card" style="border-left:4px solid var(--accent);padding:12px 14px;">' +
'<div class="row-between"><span class="badge badge-coral">পিন্ড নোটিশ</span><span class="muted">' + FS.formatDateBn(pinned.created_at) + '</span></div>' +
'<div style="margin-top:6px;font-weight:700;">' + FS.esc(pinText) + '</div>' +
'</div>';
}
}
if (isHubUser) {
html +=
'<div class="seg-tabs" style="margin-bottom:12px;">' +
'<button class="seg-tab ' + (!isMemberView ? 'active' : '') + '" data-ws-view="admin">অ্যাডমিন প্যানেল</button>' +
'<button class="seg-tab ' + (isMemberView ? 'active' : '') + '" data-ws-view="member">আমার সদস্য ভিউ</button>' +
'</div>';
}
if (!myAck) {
html += '<div class="glass-card row-between" style="padding:11px 14px;">' +
'<div><strong>নীতিমালা (v' + FS.toBn(latestPolVer) + ') সম্মতি বাকি</strong><div class="muted">পড়ে "আমি একমত" বাটনে ট্যাপ করুন</div></div>' +
'<button id="hm-go-pol" class="btn btn-sm btn-coral">দেখুন</button>' +
'</div>';
}
var pendingPayReqs = (state.payment_requests || []).filter(function(r) { return r.status === 'pending'; });
if (showAdminFeatures && isStaff && pendingPayReqs.length > 0) {
html += '<div class="glass-card row-between" style="border-left:4px solid #10B981;padding:11px 14px;">' +
'<div><strong>' + FS.toBn(pendingPayReqs.length) + 'টি সেল্ফ পেমেন্ট রিকোয়েস্ট</strong><div class="muted">যাচাই করে ১-ক্লিকে অনুমোদন করুন</div></div>' +
'<button id="hm-go-payreqs" class="btn btn-sm btn-green">দেখুন</button>' +
'</div>';
}
if (showAdminFeatures && isAdmin && (state.join_requests || []).length > 0) {
html += '<div class="glass-card row-between" style="padding:11px 14px;">' +
'<div><strong>' + FS.toBn(state.join_requests.length) + ' জন নতুন যোগদানের আবেদন</strong><div class="muted">সদস্য ট্যাবে অ্যাপ্রুভ করুন</div></div>' +
'<button id="hm-go-reqs" class="btn btn-sm btn-blue">অ্যাপ্রুভ</button>' +
'</div>';
}
var pendingMcReqs = (state.governance || []).filter(function(g) { return g.kind === 'maker_checker' && g.status === 'pending'; });
if (showAdminFeatures && ['owner', 'admin'].indexOf(state.role) !== -1 && pendingMcReqs.length > 0) {
html += '<div class="glass-card row-between" style="border-left:4px solid #F59E0B;padding:11px 14px;">' +
'<div><strong>' + FS.toBn(pendingMcReqs.length) + 'টি বড় লেনদেন ২য় অনুমোদন বাকি</strong><div class="muted">Maker-Checker যাচাই করে অনুমোদন দিন</div></div>' +
'<button id="hm-go-mc" class="btn btn-sm btn-gold">দেখুন</button>' +
'</div>';
}
var modsHome = (state.settings && state.settings.modules) || {};
if (modsHome.welfare_fund) {
html += '<div class="glass-card row-between" style="border-left:4px solid #10B981;padding:10px 14px;margin-bottom:10px;">' +
'<div><strong>কল্যাণ ও জরুরি তহবিল</strong><div class="muted">জমা: ' + FS.taka(c.welfareIn || 0) + ' • সাহায্য ব্যয়: ' + FS.taka(c.welfareOut || 0) + '</div></div>' +
'<div class="row-gap" style="gap:6px;"><strong style="color:var(--accent-green);">' + FS.taka(c.welfareBalance || 0) + '</strong>' +
(showAdminFeatures ? '<button id="hm-go-wf" class="btn btn-sm btn-green">খুলুন</button>' : '') +
'</div>' +
'</div>';
}
var pendingLoanReqs = (state.loan_requests || []).filter(function(r) { return r.status === 'pending'; });
if (showAdminFeatures && FS.hasPerm(state, 'can_manage_loans') && pendingLoanReqs.length > 0) {
html += '<div class="glass-card row-between" style="border-left:4px solid var(--accent-blue);padding:11px 14px;">' +
'<div><strong>' + FS.toBn(pendingLoanReqs.length) + 'টি নতুন ঋণ আবেদন</strong><div class="muted">হিসাব → ঋণ ট্যাবে পর্যালোচনা করুন</div></div>' +
'<button id="hm-go-loanreqs" class="btn btn-sm btn-blue">দেখুন</button>' +
'</div>';
}
var myGuarReqs = (state.loan_requests || []).filter(function(r) { return r.guarantor_user_id === myUid && r.guarantor_status === 'pending' && r.status === 'awaiting_guarantor'; });
if (myGuarReqs.length > 0) {
html += '<div class="glass-card row-between" style="border-left:4px solid #F59E0B;padding:11px 14px;">' +
'<div><strong>' + FS.toBn(myGuarReqs.length) + 'টি জামিনদার সম্মতির অনুরোধ</strong><div class="muted">সম্মতি বা বাতিল করতে আমার ঋণ ট্যাবে যান</div></div>' +
'<button id="hm-go-myguar" class="btn btn-sm btn-gold">দেখুন</button>' +
'</div>';
}
if (FS._DayTools) {
html += FS._DayTools.renderUpcomingMeetingHomeCard(state);
}
if (FS._HomeHubs && ext) {
html += FS._HomeHubs.renderHeroKpisHtml(c, ext);
if (isMemberView && myMem) {
html += FS._HomeHubs.renderMemberCountdownAndFinanceHtml(state, myMem, c, ext);
}
if (showAdminFeatures) {
html += FS._HomeHubs.renderBackupReminderHtml(state);
}
html += FS._HomeHubs.renderFiveHubsHtml(state, c, ext, showAdminFeatures);
html += FS._HomeHubs.renderAllMetricsFoldHtml(state, c, ext, showAdminFeatures);
html += FS._HomeHubs.renderInvestmentSectorCardHtml(ext, showAdminFeatures);
}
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
((isPro || isMemberView) ?
'<div class="neo-inset" style="margin-top:10px;font-size:12.5px;">' +
'<div class="row-between"><span class="muted">সমিতির মোট সদস্য সঞ্চয়</span><strong>' + FS.taka(c.totalSavings) + '</strong></div>' +
'<div class="row-between" style="margin-top:4px;"><span class="muted">চলমান ঋণ (' + FS.toBn(c.activeLoansCount) + 'টি) মোট বকেয়া</span><strong>' + FS.taka(c.totalLoansReceivable) + '</strong></div>' +
'<div class="row-between" style="margin-top:4px;"><span class="muted">বিনিয়োগকৃত মূলধন (FDR/জমি/প্রকল্প)</span><strong>' + FS.taka(c.assetNetInvested) + '</strong></div>' +
'<div class="row-between" style="margin-top:4px;"><span class="muted">সমিতির দেনা (Loan Payable)</span><strong style="color:var(--accent);">' + FS.taka(c.totalLoansPayable) + '</strong></div>' +
'<div class="row-between" style="margin-top:4px;"><span class="muted">বণ্টনযোগ্য নিট মুনাফা</span><strong style="color:var(--accent-green);">' + FS.taka(c.netProfit) + '</strong></div>' +
(isMemberView
? ((!c.hasAnonLedger || (state.public_period_stats && state.public_period_stats.period === c.period))
? '<div class="row-between" style="margin-top:4px;"><span class="muted">চলতি মাসের আদায় অবস্থান</span><strong>পরিশোধিত ' + FS.toBn(c.paidCount) + ' জন • বাকি ' + FS.toBn(c.unpaidCount) + ' জন</strong></div>'
: '')
: '<div class="row-between" style="margin-top:4px;"><span class="muted">আজকের মোট আদায়</span><strong>' + FS.taka(c.todayCollected) + '</strong></div>') +
'</div>' : '') +
'</div>';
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
'<div class="row-between"><span style="font-weight:700;">১২ মাসের বার্ষিক জমা (' + FS.toBn(selYear) + ')</span>' + (showAdminFeatures && FS.hasPerm(state, 'can_export_reports') ? '<button id="hm-open-repcenter" class="btn btn-sm btn-gold">রিপোর্ট কেন্দ্র</button>' : '') + '</div>' +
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
'';
var appCfg = FS.Auth.getAppConfig();
if (appCfg.broadcast_notice) {
html = '<div class="broadcast-strip"><strong>সিস্টেম নোটিশ: </strong>' + FS.esc(appCfg.broadcast_notice) + '</div>' + html;
}
if (isMemberView && myMem) {
var isZeroShareMgr = myMem.shares !== undefined && myMem.shares !== '' && Number(myMem.shares) === 0;
var msMy = (!isZeroShareMgr && FS.SmartPay) ? FS.SmartPay.computeMemberStatus(state, myMem) : null;
html +=
'<div class="neo-card" style="padding:13px;">' +
'<div class="row-between" style="margin-bottom:8px;">' +
'<div><strong>আমার সদস্য পোর্টাল</strong>' +
'<div class="muted">' + FS.esc(myMem.name) + ' • #' + FS.esc(FS.padMemberNo(myMem.member_no)) + ' • ' + FS.esc(FS.ROLE_LABELS[state.role] || state.role) + '</div></div>' +
(isZeroShareMgr ? '<span class="badge badge-blue">শুধু ম্যানেজার (০ শেয়ার)</span>' : '<span class="badge badge-green">শেয়ার: ' + FS.toBn(myMem.shares || 1) + '</span>') +
'</div>' +
(isZeroShareMgr
? '<div class="neo-inset muted" style="margin-bottom:9px;font-size:12px;">আপনি এই সমিতিতে ০-শেয়ার ম্যানেজার হিসেবে আছেন (মাসিক কিস্তিমুক্ত)।</div>'
: (msMy
? '<div class="neo-inset" style="margin-bottom:9px;font-size:12px;">' +
'<div class="row-between"><span>পরিশোধিত মাস:</span><strong>' + FS.esc(msMy.paidThroughLabel) + '</strong></div>' +
(msMy.initialDepositRequired > 0 ? '<div class="row-between" style="margin-top:3px;"><span>প্রাথমিক জমা:</span><strong>' + FS.taka(msMy.initialDepositPaid) + ' / ' + FS.taka(msMy.initialDepositRequired) + '</strong></div>' : '') +
'<div class="row-between" style="margin-top:3px;"><span>অবস্থা:</span><strong style="color:' + (msMy.dueAmount > 0 ? 'var(--accent)' : 'var(--accent-green)') + ';">' +
(msMy.dueAmount > 0 ? ('বকেয়া ' + FS.taka(msMy.dueAmount) + ' (' + FS.toBn(msMy.dueMonths) + ' মাস)') : (msMy.advanceAmount > 0 ? ('অগ্রিম ' + FS.taka(msMy.advanceAmount) + ' (' + FS.toBn(msMy.advanceMonths) + ' মাস)') : 'হালনাগাদ ✓')) +
'</strong></div>' +
'</div>'
: '')) +
(!isZeroShareMgr ? '<button id="qa-self-pay" class="btn btn-coral" style="width:100%;margin-bottom:8px;">' + FSIcons.svg('plus', 15) + ' আমি কিস্তি পাঠিয়েছি (পেমেন্ট রিকোয়েস্ট)</button>' : '') +
'<div class="grid-2" style="gap:7px;">' +
'<button id="qa-my-pb" class="btn btn-sm btn-blue">আমার পাসবই</button>' +
'<button id="qa-my-idcard" class="btn btn-sm btn-gold">ID কার্ড</button>' +
'<button id="qa-my-kyc" class="btn btn-sm">আমার KYC</button>' +
'<button id="qa-my-prof" class="btn btn-sm">ছবি / ঠিকানা</button>' +
'<button id="qa-my-verify" class="btn btn-sm">রসিদ যাচাই</button>' +
'<button id="qa-my-calc" class="btn btn-sm">ঋণ ক্যালকুলেটর</button>' +
'</div>' +
'</div>';
}
if (showAdminFeatures && FS._HomeHubs) {
html += FS._HomeHubs.renderAdminQuickGrid8Html(state, isStaff, isAdmin);
} else if (showAdminFeatures) {
html += '<button id="qa-collect" class="btn btn-coral">কিস্তি</button><button id="qa-bulk-collect" class="btn btn-green">বাল্ক</button><button id="qa-expense" class="btn btn-blue">খরচ</button>';
}
if (showAdminFeatures) {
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
}
var memNameMap = {};
(state.members || []).forEach(function(m) { memNameMap[m.member_id] = m.name; });
var ORG_TRANSPARENT_TYPES = {
office_income: true, office_expense: true,
asset_invest: true, asset_return: true,
invest_profit: true, invest_loss: true,
loan_taken: true, loan_taken_repay: true,
welfare_out: true
};
var recentTxs = (state.ledger || []).filter(function(t) {
if (String(t.is_voided) === 'yes') return false;
if (showAdminFeatures) return true;
if (ORG_TRANSPARENT_TYPES[t.type]) return true;
return !!(myMem && t.member_id === myMem.member_id);
})
.sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); })
.slice(0, 8);
html +=
'<div class="neo-card">' +
'<div class="row-between" style="margin-bottom:10px;">' +
'<div>' +
'<div style="font-weight:700;">' + (showAdminFeatures ? 'সাম্প্রতিক লেনদেন ও খরচের বিবরণী' : 'আমার লেনদেন ও সমিতির আয়-ব্যয়') + '</div>' +
'<div class="muted">' + (showAdminFeatures ? ('সর্বশেষ ' + FS.toBn(recentTxs.length) + 'টি এন্ট্রি (কিস্তি, আয়, ব্যয় ও ঋণ)') : 'আপনার নিজস্ব লেনদেন ও সমিতির সাধারণ আয়, ব্যয় ও বিনিয়োগ') + '</div>' +
'</div>' +
'<button id="hm-all-ledger" class="btn btn-sm btn-gold">' + (showAdminFeatures ? 'সব দেখুন →' : 'পাসবই →') + '</button>' +
'</div>' +
(recentTxs.length === 0
? '<div class="neo-inset muted-center">এখনো কোনো লেনদেন বা খরচ এন্ট্রি হয়নি।</div>'
: recentTxs.map(function(tx) {
var isOut = ['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'transfer_out', 'asset_invest', 'invest_loss', 'welfare_out', 'dividend_cash'].indexOf(tx.type) !== -1;
var actorName = ORG_TRANSPARENT_TYPES[tx.type]
? 'সমিতি অফিস'
: (tx.member_id ? (memNameMap[tx.member_id] || tx.member_id) : 'সমিতি অফিস');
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
if (FS._HomeHubs) FS._HomeHubs.bindHubEvents(container, state);
if (FS._DayTools) FS._DayTools.bindUpcomingMeetingHomeCard(container, state);
if (document.getElementById('qa-my-verify') && FS._DayTools) document.getElementById('qa-my-verify').onclick = function() { FS._DayTools.openReceiptVerifierModal(state); };
if (document.getElementById('qa-my-calc') && FS._DayTools) document.getElementById('qa-my-calc').onclick = function() { FS._DayTools.openLoanCalculatorModal(state); };
if (FS.Launcher && typeof FS.Launcher.bindPendingInviteButtons === 'function') {
FS.Launcher.bindPendingInviteButtons(container, function(res, dec) {
if (dec === 'accept' && res.somity_id) FS.App.openSomity(res.somity_id);
else FS.SomityHome.render(container, state);
});
}
container.querySelectorAll('[data-ws-view]').forEach(function(b) {
b.onclick = function() {
FS.setWorkspaceView(b.getAttribute('data-ws-view'));
FS.App.renderCurrentTab();
};
});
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
if (document.getElementById('hm-go-mc')) {
document.getElementById('hm-go-mc').onclick = function() {
if (FS.Governance) FS.Governance.setSubView('mc');
FS.Ledger.setSubTab('gov');
FS.App.switchTab('ledger');
};
}
if (document.getElementById('hm-go-wf')) {
document.getElementById('hm-go-wf').onclick = function() {
FS.Ledger.setSubTab('welfare');
FS.App.switchTab('ledger');
};
}
if (document.getElementById('hm-go-loanreqs')) {
document.getElementById('hm-go-loanreqs').onclick = function() { FS.Ledger.setSubTab('loans'); FS.App.switchTab('ledger'); };
}
if (document.getElementById('hm-go-myguar')) {
document.getElementById('hm-go-myguar').onclick = function() {
if (state.role !== 'member' && typeof FS.setWorkspaceView === 'function') FS.setWorkspaceView('member');
FS.Ledger.setSubTab('my_loans');
FS.App.switchTab('ledger');
};
}
if (document.getElementById('qa-collect')) {
document.getElementById('qa-collect').onclick = function() { FS.Ledger.openAddTxModal(state); };
}
if (document.getElementById('qa-bulk-collect')) {
document.getElementById('qa-bulk-collect').onclick = function() {
if (FS.Ledger && FS.Ledger.openBulkCollectModal) FS.Ledger.openBulkCollectModal(state);
};
}
if (document.getElementById('qa-expense')) {
document.getElementById('qa-expense').onclick = function() { FS.Ledger.openAddTxModal(state, '', 0, 'office_expense'); };
}
if (document.getElementById('qa-my-pb') && myMem && FS.MembersPolicy) {
document.getElementById('qa-my-pb').onclick = function() { FS.MembersPolicy.openDigitalPassbook(state, myMem.member_id); };
}
if (document.getElementById('qa-my-prof') && myMem && FS.MembersPolicy) {
document.getElementById('qa-my-prof').onclick = function() { FS.MembersPolicy.openSelfProfileModal(state, myMem.member_id); };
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
if (member && member.shares !== undefined && member.shares !== '' && Number(member.shares) === 0) return 0;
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
var shares = (member.shares !== undefined && member.shares !== '') ? Math.max(0, Number(member.shares)) : 1;
if (shares === 0) {
return {
isManagerOnly: true,
startMonth: (st.start_month ? FS.normalizePeriod(st.start_month) : FS.curPeriod()),
monthsElapsed: 0, currentRate: 0,
initialDepositRequired: 0, initialDepositPaid: 0, initialShortfall: 0,
legacyDeposit: 0, onetimeCapital: 0, monthlyPoolPaid: 0, netInstallmentPaid: 0,
totalPrincipal: 0, expectedTotal: 0, dueMonths: 0, dueAmount: 0,
advanceMonths: 0, advanceAmount: 0, partialBalanceAmount: 0,
remainingToCompletePartial: 0, completedMonthsCount: 0,
nextUnpaidIdx: ymToIdx(FS.curPeriod()),
paidThroughLabel: 'শুধু ম্যানেজার (০ শেয়ার — কিস্তিমুক্ত)', effectiveShares: 0
};
}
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
} else if (t.type === 'onetime_capital' || t.type === 'dividend_reinvest') {
onetimeCapital += amt;
} else if (t.type === 'withdraw') {
withdrawn += amt;
}
});
var startYm = cfg.start_month || (st.start_month ? FS.normalizePeriod(st.start_month) : '') || earliestTxYm || targetYm;
var startIdx = ymToIdx(startYm);
if (startIdx > targetIdx) startIdx = targetIdx;
var expectedTotal = 0;
var monthsElapsed = (targetIdx - startIdx) + 1;
for (var i = startIdx; i <= targetIdx; i++) {
expectedTotal += FS.SmartPay.getRateForMonth(state, member, idxToYm(i));
}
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
var initCov = Math.min(amt, st.initialShortfall);
var remInit = Math.max(0, st.initialShortfall - initCov);
var amtForInst = Math.max(0, amt - initCov);
if (initCov > 0) {
parts.push('প্রাথমিক জমায় যুক্ত: ' + FS.taka(initCov) + (remInit > 0 ? (' (আরও বাকি ' + FS.taka(remInit) + ')') : ' (সম্পূর্ণ ✓)'));
}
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
var bCls = r.status === 'approved' ? 'badge-green' : ((r.status === 'rejected' || r.status === 'cancelled') ? 'badge-coral' : 'badge-blue');
var bLbl = r.status === 'approved' ? 'অনুমোদিত ✓' : (r.status === 'cancelled' ? 'বাতিলকৃত' : (r.status === 'rejected' ? 'বাতিল' : 'পেন্ডিং'));
return '<div class="neo-inset row-between" style="margin-bottom:6px;font-size:12px;gap:6px;">' +
'<div><strong>' + FS.taka(r.amount) + '</strong> (' + FS.esc(FS.WALLET_LABELS[r.method] || r.method) + ')' +
'<div class="muted">' + FS.formatDateBn(r.created_at) + (r.trx_id ? ' • Trx: ' + FS.esc(r.trx_id) : '') + (r.admin_note ? ' • ' + FS.esc(r.admin_note) : '') + '</div></div>' +
'<div class="row-gap" style="gap:5px;">' +
'<span class="badge ' + bCls + '">' + bLbl + '</span>' +
(r.status === 'pending' ? '<button type="button" class="btn btn-sm btn-danger" style="padding:3px 7px;font-size:11px;" data-sp-cancel="' + FS.esc(r.req_id) + '">বাতিল</button>' : '') +
'</div>' +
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
'<select id="sp-method" class="neo-select">' + FS.UI.walletOptionsHtml('bkash', ['bkash', 'nagad', 'bank', 'cash']) + '</select></div>' +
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
root.querySelectorAll('[data-sp-cancel]').forEach(function(b) {
b.onclick = function() {
var rid = b.getAttribute('data-sp-cancel');
FS.UI.confirmModal('রিকোয়েস্ট বাতিল', 'আপনি কি আপনার এই পেন্ডিং পেমেন্ট রিকোয়েস্টটি বাতিল করতে চান?', 'হ্যাঁ, বাতিল করুন', async function() {
var r = await FS.Api.call('pay_req_cancel', { somity_id: FS.App.activeSomityId, req_id: rid });
FS.UI.toast(r.ok ? r.message : (r.error || 'বাতিল করতে ব্যর্থ'));
if (r.ok) FS.App.refreshActive(true);
}, true);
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
var bg = ctx.createLinearGradient(0, 0, 620, 390);
bg.addColorStop(0, '#0F4C3A');
bg.addColorStop(0.55, '#146C51');
bg.addColorStop(1, '#0C342B');
ctx.fillStyle = bg;
ctx.fillRect(0, 0, 620, 390);
var rib = ctx.createLinearGradient(0, 0, 620, 0);
rib.addColorStop(0, '#FF8E53');
rib.addColorStop(1, '#F59E0B');
ctx.fillStyle = rib;
ctx.fillRect(0, 0, 620, 12);
ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
ctx.fillRect(20, 26, 580, 344);
ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
ctx.lineWidth = 2;
ctx.strokeRect(20, 26, 580, 344);
var logo = await FS.UI.loadImage(st.icon_data_url || './icon-192.png');
if (logo) ctx.drawImage(logo, 38, 40, 56, 56);
ctx.fillStyle = '#FFFFFF';
ctx.font = 'bold 24px sans-serif';
ctx.textAlign = 'left';
ctx.fillText(String(st.name || 'ফ্রেন্ডস সমবায় সমিতি').slice(0, 30), 108, 66);
ctx.fillStyle = '#D1FAE5';
ctx.font = '14px sans-serif';
ctx.fillText('ডিজিটাল সদস্য পরিচয়পত্র (MEMBER ID CARD) • কোড: ' + (st.invite_code || '-'), 108, 90);
ctx.fillStyle = '#E2E8F0';
ctx.fillRect(40, 118, 128, 148);
var photo = await FS.UI.loadImage(m.photo_url);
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
var seal = await FS.UI.loadImage(st.seal_data_url);
if (seal) ctx.drawImage(seal, 44, 286, 68, 68);
var sig = await FS.UI.loadImage(st.signature_data_url);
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
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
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
var mods = Object.assign({ tan_somity: false, dps_fdr: false, officer_mode: false, office_finance: true, investments_land: true, welfare_fund: false, doc_vault: true }, st.modules || {});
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
'<div class="neo-inset" style="margin-top:10px;">' +
'<label class="field-lbl" style="margin-top:0;">বড় লেনদেনে ২ জনের অনুমোদন সীমা — Maker-Checker (৳)</label>' +
'<input id="st-mc-limit" type="number" class="neo-input" value="' + Number(st.maker_checker_limit || 0) + '" placeholder="০ = বন্ধ, যেমন: 10000" />' +
'<div class="muted" style="font-size:11px;margin-top:4px;">০ রাখলে বন্ধ থাকবে; ১০,০০০ দিলে ক্যাশিয়ার/স্টাফ ১০,০০০+ টাকার ব্যয়, উত্তোলন, ঋণ বা বিনিয়োগ করলে Owner/অন্য অ্যাডমিনের অনুমোদন লাগবে।</div>' +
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
['investments_land', 'মাল্টি-ব্যাংক, বিনিয়োগ ও জমি মডিউল'],
['welfare_fund', 'কল্যাণ / জরুরি তহবিল (শেয়ার থেকে আলাদা)'],
['doc_vault', 'সমিতির ডকুমেন্ট ও দলিল ভল্ট']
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
patch.maker_checker_limit = Math.max(0, Number(document.getElementById('st-mc-limit').value || 0));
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
function openSelfProfileModal(state, memberId) {
var m = (state.members || []).find(function(x) { return x.member_id === memberId; });
if (!m) return;
var newPhoto = undefined;
FS.UI.openModal('আমার প্রোফাইল আপডেট (ছবি ও ঠিকানা)',
'<div class="neo-inset muted" style="margin-bottom:10px;font-size:12px;">আপনার নাম, মোবাইল নম্বর ও শেয়ার শুধু সমিতি অ্যাডমিন পরিবর্তন করতে পারবেন। এখান থেকে আপনি নিজের ছবি ও ঠিকানা/এলাকা আপডেট করতে পারবেন।</div>' +
'<div style="text-align:center;margin-bottom:10px;">' +
'<img id="sp-prof-prev" src="' + FS.esc(m.photo_url || './icon-192.png') + '" width="76" height="76" style="border-radius:50%;object-fit:cover;box-shadow:var(--shadow-out-sm);" alt="" />' +
'</div>' +
'<label class="field-lbl">নতুন প্রোফাইল ছবি (ঐচ্ছিক)</label>' +
'<input id="sp-prof-photo" type="file" accept="image/*" class="neo-input" />' +
'<label class="field-lbl">আমার ঠিকানা / এলাকা</label>' +
'<input id="sp-prof-area" class="neo-input" value="' + FS.esc(m.area || 'সাধারণ') + '" placeholder="গ্রাম / পাড়া / এলাকা" />' +
'<button id="btn-sp-prof-save" class="btn btn-coral" style="width:100%;margin-top:14px;">প্রোফাইল সেভ করুন</button>',
function() {
document.getElementById('sp-prof-photo').onchange = async function(e) {
var f = e.target.files && e.target.files[0];
if (!f) return;
newPhoto = await FS.UI.compressImageFile(f, 200);
document.getElementById('sp-prof-prev').src = newPhoto;
FS.UI.toast('নতুন ছবি প্রস্তুত');
};
document.getElementById('btn-sp-prof-save').onclick = async function() {
var payload = {
somity_id: FS.App.activeSomityId,
area: document.getElementById('sp-prof-area').value.trim() || 'সাধারণ'
};
if (newPhoto !== undefined) payload.photo_url = newPhoto;
var btn = document.getElementById('btn-sp-prof-save');
btn.disabled = true; btn.textContent = 'সেভ হচ্ছে...';
var r = await FS.Api.call('member_self_profile_save', payload);
btn.disabled = false;
FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
};
}
);
}
FS._MembersPolicyExt = {
renderPolicy: renderPolicy,
renderSettings: renderSettings,
openSelfProfileModal: openSelfProfileModal
};
})(window);
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
var activeSub = 'members';
var statusFilter = 'active';
var searchQuery = '';
var areaFilter = 'all';
var memPageSize = 50;
function parseNominee(raw) {
return FS.safeJson ? FS.safeJson(raw, {}) : {};
}
function avatarHtml(m) {
if (m.photo_url) {
return '<img class="member-avatar" src="' + FS.esc(m.photo_url) + '" alt="" />';
}
var ch = String(m.name || '?').trim().slice(0, 1);
return '<div class="member-avatar">' + FS.esc(ch) + '</div>';
}
FS.MembersPolicy = {
avatarHtml: avatarHtml,
openDigitalPassbook: function(state, memberId) { openDigitalPassbook(state, memberId); },
openSelfProfileModal: function(state, memberId) { FS._MembersPolicyExt.openSelfProfileModal(state, memberId); },
setSubTab: function(sub) {
activeSub = sub || 'members';
},
render: function(container, state) {
var isMemberView = FS.isMemberViewActive(state);
var isHubUser = state.role !== 'member' && !isMemberView;
var canBackup = !isMemberView && (state.role === 'owner' || (FS.Auth && FS.Auth.isAppAdmin()));
var canApprove = !isMemberView && FS.hasPerm(state, 'can_approve_members');
var canPolicy = !isMemberView && FS.hasPerm(state, 'can_manage_policy');
var canSettings = !isMemberView && FS.hasPerm(state, 'can_manage_settings');
var showVault = !((state.settings && state.settings.modules && state.settings.modules.doc_vault === false));
var canManageVault = !isMemberView && ['owner', 'admin'].indexOf(state.role) !== -1;
if (activeSub === 'hub' && !isHubUser) activeSub = 'members';
if (activeSub === 'vault' && !showVault) activeSub = 'members';
if (activeSub === 'backup' && !canBackup) activeSub = isHubUser ? 'hub' : 'members';
if (activeSub === 'settings' && !canSettings) activeSub = isHubUser ? 'hub' : 'members';
var pendingReqs = (state.join_requests || []).length;
var reqBadge = (canApprove && pendingReqs > 0) ? ' (' + FS.toBn(pendingReqs) + ')' : '';
var returnAdminBar = (state.role !== 'member' && isMemberView)
? '<div class="glass-card row-between" style="padding:9px 12px;margin-bottom:10px;border-left:4px solid var(--accent-blue);">' +
'<span style="font-size:12.5px;font-weight:700;">আমার সদস্য ভিউ চালু আছে</span>' +
'<button id="btn-mp-back-admin" class="btn btn-sm btn-coral">অ্যাডমিন প্যানেল</button>' +
'</div>'
: '';
container.innerHTML =
returnAdminBar +
'<div class="seg-tabs">' +
(isHubUser ? '<button class="seg-tab ' + (activeSub === 'hub' ? 'active' : '') + '" data-mp="hub">' + (state.role === 'owner' ? 'হাব' : 'দায়িত্ব') + '</button>' : '') +
'<button class="seg-tab ' + (activeSub === 'members' ? 'active' : '') + '" data-mp="members">সদস্য' + reqBadge + '</button>' +
'<button class="seg-tab ' + (activeSub === 'policy' ? 'active' : '') + '" data-mp="policy">নীতিমালা</button>' +
(showVault ? '<button class="seg-tab ' + (activeSub === 'vault' ? 'active' : '') + '" data-mp="vault">দলিল ভল্ট</button>' : '') +
(canBackup ? '<button class="seg-tab ' + (activeSub === 'backup' ? 'active' : '') + '" data-mp="backup">ব্যাকআপ</button>' : '') +
(canSettings ? '<button class="seg-tab ' + (activeSub === 'settings' ? 'active' : '') + '" data-mp="settings">সেটিংস</button>' : '') +
'</div>' +
'<div id="mp-slot"></div>';
if (document.getElementById('btn-mp-back-admin')) {
document.getElementById('btn-mp-back-admin').onclick = function() {
FS.setWorkspaceView('admin');
FS.MembersPolicy.render(container, state);
};
}
container.querySelectorAll('[data-mp]').forEach(function(b) {
b.onclick = function() {
activeSub = b.getAttribute('data-mp');
FS.MembersPolicy.render(container, state);
};
});
var slot = document.getElementById('mp-slot');
if (activeSub === 'hub' && FS.AdminHub) FS.AdminHub.render(slot, state);
else if (activeSub === 'members') renderMembers(slot, state, canApprove, isMemberView);
else if (activeSub === 'policy') FS._MembersPolicyExt.renderPolicy(slot, state, canPolicy);
else if (activeSub === 'vault' && showVault && FS._TrustVault) FS._TrustVault.renderDocumentVault(slot, state, canManageVault);
else if (activeSub === 'backup' && canBackup) {
if (FS.Reports && typeof FS.Reports.renderBackupPanel === 'function') {
FS.Reports.renderBackupPanel(slot, state);
}
} else {
FS._MembersPolicyExt.renderSettings(slot, state);
}
}
};
/* ==================== 1. MEMBERS, RBAC, JOIN APPROVALS, SHADOW LINK & PASSBOOK ==================== */
function renderMembers(slot, state, isAdmin, forceMemberView) {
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
var canInspectStaff = !forceMemberView && (isAdmin || ['owner', 'admin', 'auditor', 'cashier', 'officer'].indexOf(state.role) !== -1 || FS.hasPerm(state, 'can_view_audit') || FS.hasPerm(state, 'can_collect'));
var dueMemberIds = {};
var dueCount = 0;
if (canInspectStaff && FS.LedgerCalc) {
var dueCalc = FS.LedgerCalc.compute(state);
(dueCalc.defaulters || []).forEach(function(d) {
if (d && d.member) { dueMemberIds[d.member.member_id] = d.due; dueCount++; }
});
} else if (statusFilter === 'due') {
statusFilter = 'active';
}
var distinctAreas = [];
allMembers.forEach(function(m) {
var a = String(m.area || 'সাধারণ').trim() || 'সাধারণ';
if (distinctAreas.indexOf(a) === -1) distinctAreas.push(a);
});
if (areaFilter !== 'all' && distinctAreas.indexOf(areaFilter) === -1) areaFilter = 'all';
html +=
'<div class="row-gap" style="margin-bottom:10px;flex-wrap:nowrap;">' +
'<input id="mem-search" class="neo-input" value="' + FS.esc(searchQuery) + '" placeholder="নাম, #নম্বর, মোবাইল বা এলাকা খুঁজুন..." style="flex:1;" />' +
(distinctAreas.length > 1
? '<select id="mem-area-filter" class="neo-select" style="width:128px;padding:9px 8px;font-size:12px;">' +
'<option value="all">সব এলাকা</option>' +
distinctAreas.map(function(a) { return '<option value="' + FS.esc(a) + '" ' + (areaFilter === a ? 'selected' : '') + '>' + FS.esc(a) + '</option>'; }).join('') +
'</select>'
: '') +
'</div>' +
'<div class="chip-bar">' +
'<button class="chip-btn ' + (statusFilter === 'active' ? 'active' : '') + '" data-mf="active">সক্রিয় (' + FS.toBn(activeCount) + ')</button>' +
(canInspectStaff ? '<button class="chip-btn ' + (statusFilter === 'due' ? 'active' : '') + '" data-mf="due">বকেয়া আছে (' + FS.toBn(dueCount) + ')</button>' : '') +
'<button class="chip-btn ' + (statusFilter === 'offline' ? 'active' : '') + '" data-mf="offline">অফলাইন (' + FS.toBn(offlineCount) + ')</button>' +
'<button class="chip-btn ' + (statusFilter === 'left' ? 'active' : '') + '" data-mf="left">বিদায়ী (' + FS.toBn(leftCount) + ')</button>' +
'<button class="chip-btn ' + (statusFilter === 'all' ? 'active' : '') + '" data-mf="all">সব (' + FS.toBn(allMembers.length) + ')</button>' +
'</div>' +
'<div id="mem-list-box"></div>';
slot.innerHTML = html;
function drawList() {
var ql = searchQuery.toLowerCase();
var filtered = allMembers.filter(function(m) {
if (statusFilter === 'active' && m.status !== 'active') return false;
if (statusFilter === 'due' && (!canInspectStaff || !dueMemberIds[m.member_id])) return false;
if (statusFilter === 'offline' && (m.status !== 'active' || !!m.user_id)) return false;
if (statusFilter === 'left' && m.status === 'active') return false;
if (areaFilter !== 'all' && (String(m.area || 'সাধারণ').trim() || 'সাধারণ') !== areaFilter) return false;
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
var curSess = FS.Auth.getSession();
var myUidNow = curSess && curSess.user ? curSess.user.user_id : '';
var canInspectAll = !forceMemberView && (isAdmin || ['owner', 'admin', 'auditor'].indexOf(state.role) !== -1 || FS.hasPerm(state, 'can_view_audit'));
var visibleMems = filtered.slice(0, memPageSize);
var savingsMap = (FS.LedgerCalc ? FS.LedgerCalc.compute(state).memberSavings : {}) || {};
listBox.innerHTML = visibleMems.map(function(m) {
var isMe = !!(myUidNow && m.user_id === myUidNow);
var canSeePrivate = canInspectAll || isMe;
var bal = canSeePrivate ? Number(savingsMap[m.member_id] || 0) : 0;
var isLeft = m.status !== 'active';
var nom = canSeePrivate ? parseNominee(m.nominee_json) : {};
return '<div class="neo-card" style="' + (isLeft ? 'opacity:0.68;' : '') + '">' +
'<div class="row-between" style="align-items:flex-start;">' +
'<div class="row-gap" style="align-items:flex-start;">' +
avatarHtml(m) +
'<div>' +
'<div style="font-weight:700;font-size:15px;">' + FS.esc(m.name) + ' <span class="muted">#' + FS.esc(FS.padMemberNo(m.member_no)) + '</span>' + (isMe ? ' <span class="badge badge-green">আপনি</span>' : '') + '</div>' +
'<div class="muted">' + FS.toBn(m.phone) + ' • ' + FS.esc(m.area || 'সাধারণ') + ' • শেয়ার: ' + FS.toBn(m.shares || 1) + '</div>' +
(canSeePrivate && nom.name ? '<div class="muted">নমিনি: ' + FS.esc(nom.name) + (nom.relation ? ' (' + FS.esc(nom.relation) + ')' : '') + '</div>' : '') +
'<div class="row-gap" style="margin-top:6px;gap:5px;">' +
'<span class="badge badge-blue">' + FS.esc(FS.ROLE_LABELS[m.role] || m.role) + '</span>' +
(m.user_id ? '<span class="badge badge-green">অ্যাপ যুক্ত ✓</span>' : '<span class="badge">অফলাইন (অটো-লিংক)</span>') +
(m.status === 'suspended' ? '<span class="badge badge-coral">স্থগিত</span>' : '') +
(m.status === 'left' ? '<span class="badge badge-coral">বিদায়ী</span>' : '') +
'</div>' +
'</div>' +
'</div>' +
(canSeePrivate
? '<div style="text-align:right;"><div style="font-weight:700;font-size:15px;color:var(--accent-green);">' + FS.taka(bal) + '</div><div class="muted">সঞ্চয় স্থিতি</div></div>'
: '') +
'</div>' +
'<div class="row-gap" style="margin-top:10px;justify-content:flex-end;gap:6px;">' +
'<a class="btn btn-sm" href="tel:' + FS.esc(m.phone) + '" style="text-decoration:none;">' + FSIcons.svg('phone', 13) + ' কল</a>' +
(canSeePrivate ? '<button class="btn btn-sm btn-blue" data-passbook="' + FS.esc(m.member_id) + '">পাসবই</button>' : '') +
(canSeePrivate ? '<button class="btn btn-sm" data-idcard="' + FS.esc(m.member_id) + '">ID কার্ড</button>' : '') +
(canSeePrivate ? '<button class="btn btn-sm" data-kyc="' + FS.esc(m.member_id) + '">KYC</button>' : '') +
(isMe ? '<button class="btn btn-sm btn-green" data-self-prof="' + FS.esc(m.member_id) + '">প্রোফাইল</button>' : '') +
(isAdmin ? '<button class="btn btn-sm" data-rate="' + FS.esc(m.member_id) + '">রেট</button>' : '') +
(isAdmin && (state.role === 'owner' || m.role !== 'owner') ? '<button class="btn btn-sm btn-gold" data-edit-mem="' + FS.esc(m.member_id) + '">ম্যানেজ</button>' : '') +
'</div>' +
'</div>';
}).join('') + (filtered.length > visibleMems.length
? '<button id="btn-mem-more" class="btn btn-sm btn-blue" style="width:100%;margin-top:6px;">আরও সদস্য দেখুন (বাকি ' + FS.toBn(filtered.length - visibleMems.length) + ' জন)</button>'
: '');
if (document.getElementById('btn-mem-more')) {
document.getElementById('btn-mem-more').onclick = function() {
memPageSize += 50;
drawList();
};
}
listBox.querySelectorAll('[data-passbook]').forEach(function(b) {
b.onclick = function() { openDigitalPassbook(state, b.getAttribute('data-passbook')); };
});
listBox.querySelectorAll('[data-idcard]').forEach(function(b) {
b.onclick = function() { FS.KycIdCard.openIdCardModal(state, b.getAttribute('data-idcard')); };
});
listBox.querySelectorAll('[data-kyc]').forEach(function(b) {
b.onclick = function() { FS.KycIdCard.openKycModal(state, b.getAttribute('data-kyc')); };
});
listBox.querySelectorAll('[data-self-prof]').forEach(function(b) {
b.onclick = function() { FS._MembersPolicyExt.openSelfProfileModal(state, b.getAttribute('data-self-prof')); };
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
memPageSize = 50;
drawList();
};
if (document.getElementById('mem-area-filter')) {
document.getElementById('mem-area-filter').onchange = function(e) {
areaFilter = e.target.value || 'all';
memPageSize = 50;
drawList();
};
}
slot.querySelectorAll('[data-mf]').forEach(function(btn) {
btn.onclick = function() {
statusFilter = btn.getAttribute('data-mf');
memPageSize = 50;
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
'<label class="field-lbl">অস্থায়ী লগইন PIN (ঐচ্ছিক — ৪+ ডিজিট, প্রথম লগইনে ইউজার বাধ্যতামূলক বদলাবেন)</label>' +
'<input id="am-pin" class="neo-input" type="text" inputmode="numeric" placeholder="যেমন: 1234 (না দিলে অফলাইন সদস্য থাকবে)" />' +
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
var mNameVal = document.getElementById('am-name').value.trim();
var mPhoneVal = document.getElementById('am-phone').value.trim();
var initPinVal = document.getElementById('am-pin').value.trim();
if (initPinVal && initPinVal.length < 4) return FS.UI.toast('অস্থায়ী PIN কমপক্ষে ৪ ডিজিটের দিন');
var initPinHash = initPinVal ? await FS.Auth.hashPin(mPhoneVal, initPinVal) : '';
var res = await FS.Api.call('member_add_shadow', {
somity_id: FS.App.activeSomityId,
name: mNameVal,
phone: mPhoneVal,
initial_pin: initPinVal,
initial_pin_hash: initPinHash,
area: document.getElementById('am-area').value.trim() || 'সাধারণ',
shares: Math.max(0, Number(document.getElementById('am-shares').value === '' ? 1 : document.getElementById('am-shares').value)),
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
if (res.invited) {
FS.UI.toast(res.message || 'ব্যবহারকারীর কাছে যোগদানের আমন্ত্রণ পাঠানো হয়েছে ✓');
FS.App.refreshActive(true);
return;
}
if (res.temp_pin_set && initPinVal) {
var somName = (state.settings && state.settings.name) || 'সমিতি';
var shareMsg = 'আসসালামু আলাইকুম ' + mNameVal + ', আপনাকে "' + somName + '"-এ যুক্ত করা হয়েছে। ফ্রেন্ডস সমবায় সমিতি অ্যাপে লগইন করুন — মোবাইল: ' + mPhoneVal + ', অস্থায়ী PIN: ' + initPinVal + ' (প্রথম লগইনে নতুন PIN সেট করতে হবে)।';
FS.UI.openModal('সদস্য ও অস্থায়ী PIN প্রস্তুত ✓',
'<div class="neo-inset" style="margin-bottom:12px;font-size:13px;">' +
'<div><strong>নাম:</strong> ' + FS.esc(mNameVal) + '</div>' +
'<div><strong>মোবাইল:</strong> ' + FS.toBn(mPhoneVal) + '</div>' +
'<div><strong>অস্থায়ী PIN:</strong> <span class="badge badge-coral">' + FS.esc(initPinVal) + '</span></div>' +
'<div class="muted" style="margin-top:6px;">প্রথমবার লগইন করামাত্রই সদস্যকে নিজের নতুন গোপন PIN সেট করতে হবে।</div>' +
'</div>' +
'<div class="grid-2" style="gap:8px;">' +
'<button id="btn-tpin-sms" class="btn btn-sm btn-blue">SMS পাঠান</button>' +
'<button id="btn-tpin-wa" class="btn btn-sm btn-green">WhatsApp পাঠান</button>' +
'</div>',
function() {
document.getElementById('btn-tpin-sms').onclick = function() { FS.UI.sendFreeSms(mPhoneVal, shareMsg); };
document.getElementById('btn-tpin-wa').onclick = function() { FS.UI.sendFreeWhatsApp(mPhoneVal, shareMsg); };
}
);
} else {
FS.UI.toast(res.auto_linked ? 'সদস্য যুক্ত ও অ্যাপ অ্যাকাউন্ট অটো-লিংক হয়েছে!' : 'অফলাইন সদস্য যুক্ত হয়েছে (লগইনে অটো-লিংক হবে)');
}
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
if (t.type === 'deposit' || t.type === 'installment' || t.type === 'onetime_capital' || t.type === 'dividend') {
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
'<div class="grid-2" style="margin-top:14px;gap:8px;">' +
'<button id="pb-pdf" class="btn btn-sm btn-coral">' + FSIcons.svg('receipt', 14) + ' PDF / প্রিন্ট পাসবই</button>' +
'<button id="pb-wa" class="btn btn-sm btn-green">WhatsApp শেয়ার</button>' +
'</div>' +
'<button id="pb-sms" class="btn btn-sm btn-blue" style="width:100%;margin-top:8px;">স্থিতি SMS পাঠান</button>',
function() {
var recentLines = txs.slice(-8).map(function(t) {
return '• ' + FS.formatDateBn(t.created_at) + ' | ' + (FS.TX_TYPE_LABELS[t.type] || t.type) + ': ' + FS.taka(t.amount);
});
var summarySms = (state.settings.name || 'সমিতি') + ' পাসবই — ' + m.name + ' (#' + FS.padMemberNo(m.member_no) + '): মোট জমা ' + FS.taka(totalIn) + ', উত্তোলন ' + FS.taka(totalOut) + ', বর্তমান স্থিতি ' + FS.taka(running) + '।';
var summaryWa = '*' + (state.settings.name || 'সমিতি') + ' — ডিজিটাল পাসবই*\nসদস্য: ' + m.name + ' (#' + FS.padMemberNo(m.member_no) + ')\nমোট জমা: ' + FS.taka(totalIn) + ' | উত্তোলন: ' + FS.taka(totalOut) + '\n*বর্তমান স্থিতি: ' + FS.taka(running) + '*' + (recentLines.length ? ('\n\nসর্বশেষ লেনদেন:\n' + recentLines.join('\n')) : '');
document.getElementById('pb-sms').onclick = function() { FS.UI.sendFreeSms(m.phone, summarySms); };
document.getElementById('pb-wa').onclick = function() { FS.UI.sendFreeWhatsApp(m.phone, summaryWa); };
document.getElementById('pb-pdf').onclick = function() {
if (global.FriendsBridge && typeof global.FriendsBridge.printWebView === 'function') {
global.FriendsBridge.printWebView('Passbook_' + FS.padMemberNo(m.member_no));
} else {
global.print();
}
};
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
'<div><label class="field-lbl">শেয়ার (০ = শুধু ম্যানেজার)</label><input id="em-shares" type="number" min="0" class="neo-input" value="' + (m.shares !== undefined && m.shares !== '' ? m.shares : 1) + '" /></div>' +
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
shares: Math.max(0, Number(document.getElementById('em-shares').value === '' ? 1 : document.getElementById('em-shares').value)),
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
suspBtn.onclick = function() {
FS.UI.confirmModal('সদস্য স্থগিত নিশ্চিত করুন',
'আপনি কি ' + m.name + '-কে সাময়িকভাবে স্থগিত (Suspended) করতে চান?',
'হ্যাঁ, স্থগিত করুন',
async function() {
var res = await FS.Api.call('member_update', { somity_id: FS.App.activeSomityId, member_id: m.member_id, status: 'suspended' });
FS.UI.toast(res.ok ? 'সদস্য সাময়িকভাবে স্থগিত হয়েছেন' : (res.error || 'ব্যর্থ'));
if (res.ok) FS.App.refreshActive(true);
}, true
);
};
}
var leftBtn = document.getElementById('btn-em-left');
if (leftBtn) {
leftBtn.onclick = function() {
FS.UI.confirmModal('সদস্য বাদ দেওয়া নিশ্চিত করুন',
'আপনি কি ' + m.name + '-কে বিদায়ী (Soft-Delete) হিসেবে চিহ্নিত করতে চান? আগের সব হিসাব অক্ষুণ্ণ থাকবে।',
'হ্যাঁ, বাদ দিন',
async function() {
var res = await FS.Api.call('member_update', { somity_id: FS.App.activeSomityId, member_id: m.member_id, status: 'left' });
FS.UI.toast(res.ok ? 'সদস্য সফট-ডিলিট হয়েছে (আগের সব হিসাব অক্ষুণ্ণ থাকবে)' : (res.error || 'ব্যর্থ'));
if (res.ok) FS.App.refreshActive(true);
}, true
);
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
trBtn.onclick = function() {
FS.UI.confirmModal('প্রতিষ্ঠাতা (Owner) দায়িত্ব হস্তান্তর',
'আপনি কি নিশ্চিতভাবে সমিতির প্রতিষ্ঠাতা (Owner) দায়িত্ব ' + m.name + '-এর কাছে হস্তান্তর করতে চান? এরপর আপনার রোল Co-Admin হয়ে যাবে।',
'হ্যাঁ, হস্তান্তর করুন',
async function() {
var res = await FS.Api.call('member_transfer_owner', { somity_id: FS.App.activeSomityId, target_member_id: m.member_id });
FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
if (res.ok) FS.App.refreshActive(true);
}, true
);
};
}
}
);
}
})(window);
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
if (ty === 'cash_to_bank' || ty === 'fdr_credit' || ty === 'sale_credit' || ty === 'loan_credit' || ty === 'direct_deposit') {
map[t.bank_id] = (map[t.bank_id] || 0) + amt;
} else if (ty === 'bank_to_cash' || ty === 'fdr_debit' || ty === 'land_debit' || ty === 'loan_debit' || ty === 'direct_withdraw') {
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
: (t.tx_type === 'sale_credit' ? 'সম্পদ বিক্রয়/FDR জমা' : (t.tx_type === 'direct_deposit' ? 'সরাসরি জমা' : (t.tx_type === 'direct_withdraw' ? 'সরাসরি উত্তোলন/ব্যয়' : t.tx_type)))))));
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
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
var DOC_CATS = ['জমির দলিল', 'নামজারি / খতিয়ান', 'সমিতি নিবন্ধন', 'ট্রেড লাইসেন্স', 'ব্যাংক স্টেটমেন্ট', 'অন্যান্য দলিল'];
var activeDocCat = 'all';
/* ==================== 1. MAKER-CHECKER (2-PERSON APPROVAL QUEUE) ==================== */
function renderMakerCheckerQueue(body, state) {
var session = FS.Auth ? FS.Auth.getSession() : null;
var myUid = session && session.user ? session.user.user_id : '';
var canReview = ['owner', 'admin'].indexOf(state.role) !== -1;
var mcLimit = Math.max(0, Number((state.settings && state.settings.maker_checker_limit) || 0));
var list = (state.governance || []).filter(function(r) { return r.kind === 'maker_checker'; })
.slice().sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); });
var pending = list.filter(function(r) { return r.status === 'pending'; });
body.innerHTML =
'<div class="neo-card">' +
'<div class="row-between" style="margin-bottom:6px;">' +
'<div><strong>২-স্তরের অনুমোদন (Maker-Checker)</strong>' +
'<div class="muted">' + (mcLimit > 0 ? ('বর্তমান সীমা: ' + FS.taka(mcLimit) + '+ লেনদেনে ২য় অনুমোদন বাধ্যতামূলক') : 'বর্তমানে বন্ধ আছে — সমিতি → সেটিংস থেকে সীমা চালু করুন') + '</div></div>' +
'<span class="badge ' + (pending.length ? 'badge-coral' : 'badge-green') + '">' + FS.toBn(pending.length) + ' পেন্ডিং</span>' +
'</div>' +
'<div class="muted" style="font-size:11.5px;">ক্যাশিয়ার/স্টাফ বড় অঙ্কের ব্যয়, উত্তোলন, ঋণ বা বিনিয়োগ এন্ট্রি করলে Owner বা অন্য অ্যাডমিনের অনুমোদনেই চূড়ান্ত হবে (নিজের এন্ট্রি নিজে অনুমোদন করা যাবে না)।</div>' +
'</div>' +
(list.length === 0
? '<div class="neo-card muted-center">এখনো কোনো ২য় অনুমোদন (Maker-Checker) অনুরোধ আসেনি ✓</div>'
: list.slice(0, 30).map(function(r) {
var meta = FS.safeJson ? FS.safeJson(r.meta_json, {}) : {};
var isPend = r.status === 'pending';
var isSelfMaker = String(meta.maker_id || '') === myUid;
var bCls = r.status === 'approved' ? 'badge-green' : (r.status === 'rejected' ? 'badge-coral' : 'badge-blue');
var bTxt = r.status === 'approved' ? 'অনুমোদিত ✓' : (r.status === 'rejected' ? 'বাতিল' : 'অনুমোদন বাকি');
return '<div class="neo-card" style="border-left:4px solid ' + (isPend ? '#F59E0B' : (r.status === 'approved' ? '#10B981' : '#DC2626')) + ';">' +
'<div class="row-between">' +
'<div><strong>' + FS.esc(r.title) + '</strong> <span class="badge">' + FS.esc(r.ref_no) + '</span></div>' +
'<span class="badge ' + bCls + '">' + bTxt + '</span>' +
'</div>' +
'<div class="muted" style="margin-top:4px;">এন্ট্রিদাতা (Maker): <strong>' + FS.esc(meta.maker_name || r.created_by) + '</strong> • ওয়ালেট: ' + FS.esc(FS.WALLET_LABELS[meta.account_type] || meta.account_type || 'নগদ') + ' • ' + FS.formatDateBn(r.created_at) + '</div>' +
(meta.payload && meta.payload.note ? '<div class="muted" style="margin-top:2px;">বিবরণ: ' + FS.esc(meta.payload.note) + '</div>' : '') +
(meta.checker_name ? '<div class="muted" style="margin-top:2px;">যাচাইকারী (Checker): <strong>' + FS.esc(meta.checker_name) + '</strong>' + (meta.admin_note ? (' • ' + FS.esc(meta.admin_note)) : '') + '</div>' : '') +
(isPend && canReview
? (isSelfMaker
? '<div class="muted" style="margin-top:7px;color:var(--accent);font-size:11.5px;">আপনি নিজেই এই এন্ট্রির Maker — অন্য অ্যাডমিন বা Owner অনুমোদন করবেন।</div>'
: '<div class="row-gap" style="margin-top:9px;justify-content:flex-end;gap:6px;">' +
'<button class="btn btn-sm btn-green" data-mc-dec="approve" data-mc-id="' + FS.esc(r.gov_id) + '">অনুমোদন ও কার্যকর ✓</button>' +
'<button class="btn btn-sm btn-danger" data-mc-dec="reject" data-mc-id="' + FS.esc(r.gov_id) + '">বাতিল</button>' +
'</div>')
: '') +
'</div>';
}).join(''));
body.querySelectorAll('[data-mc-dec]').forEach(function(btn) {
btn.onclick = async function() {
var dec = btn.getAttribute('data-mc-dec');
var gid = btn.getAttribute('data-mc-id');
btn.disabled = true;
var r = await FS.Api.call('maker_checker_review', { somity_id: FS.App.activeSomityId, gov_id: gid, decision: dec });
FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
if (r.ok) FS.App.refreshActive(true);
else btn.disabled = false;
};
});
}
/* ==================== 2. WELFARE / EMERGENCY FUND (ISOLATED FROM SHARES & PROFIT) ==================== */
function renderWelfareFund(slot, state, isStaff, isAdmin) {
var c = FS.LedgerCalc.compute(state);
var memMap = {};
(state.members || []).forEach(function(m) { memMap[m.member_id] = m; });
var wTxs = (state.ledger || []).filter(function(t) {
return String(t.is_voided) !== 'yes' && (t.type === 'welfare_in' || t.type === 'welfare_out');
}).sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); });
slot.innerHTML =
'<div class="neo-card">' +
'<div class="row-between" style="margin-bottom:8px;">' +
'<div><strong>কল্যাণ ও জরুরি তহবিল</strong><div class="muted">মূল শেয়ার ও লভ্যাংশ থেকে সম্পূর্ণ আলাদা তহবিল</div></div>' +
'<span class="badge badge-green">স্থিতি: ' + FS.taka(c.welfareBalance || 0) + '</span>' +
'</div>' +
'<div class="grid-2" style="margin-bottom:10px;">' +
'<div class="neo-inset" style="padding:9px;"><div class="muted">মোট কল্যাণ জমা</div><strong style="color:var(--accent-green);">' + FS.taka(c.welfareIn || 0) + '</strong></div>' +
'<div class="neo-inset" style="padding:9px;"><div class="muted">মোট সাহায্য ব্যয়</div><strong style="color:var(--accent);">' + FS.taka(c.welfareOut || 0) + '</strong></div>' +
'</div>' +
(isStaff
? '<div class="grid-2" style="gap:8px;">' +
'<button id="btn-wf-in" class="btn btn-sm btn-green">+ কল্যাণ জমা</button>' +
'<button id="btn-wf-out" class="btn btn-sm btn-coral">− জরুরি সাহায্য ব্যয়</button>' +
'</div>'
: '') +
'</div>' +
'<div class="neo-card">' +
'<h3 style="margin:0 0 8px;">কল্যাণ তহবিলের ইতিহাস (' + FS.toBn(wTxs.length) + ')</h3>' +
(wTxs.length === 0
? '<div class="muted-center">এখনো কল্যাণ তহবিলে কোনো লেনদেন এন্ট্রি হয়নি।</div>'
: wTxs.slice(0, 60).map(function(tx) {
var isOut = tx.type === 'welfare_out';
var m = memMap[tx.member_id];
var who = m ? m.name : (tx.member_id === '__OTHER_MEMBER__' ? 'সদস্য' : 'সমিতি কল্যাণ ফান্ড');
return '<div class="matrix-row">' +
'<div><strong>' + FS.esc(who) + '</strong> <span class="badge ' + (isOut ? 'badge-coral' : 'badge-green') + '">' + (isOut ? 'সাহায্য ব্যয়' : 'কল্যাণ জমা') + '</span>' +
'<div class="muted">' + FS.formatDateBn(tx.created_at) + ' • ' + FS.esc(FS.WALLET_LABELS[tx.account_type] || tx.account_type) + (tx.note ? (' • ' + FS.esc(tx.note)) : '') + '</div></div>' +
'<strong style="color:' + (isOut ? 'var(--accent)' : 'var(--accent-green)') + ';">' + (isOut ? '- ' : '+ ') + FS.taka(tx.amount) + '</strong>' +
'</div>';
}).join('')) +
'</div>';
function openWelfareModal(isOut) {
var activeMems = (state.members || []).filter(function(m) { return m.status === 'active'; });
var mcLimit = Math.max(0, Number((state.settings && state.settings.maker_checker_limit) || 0));
var needMcWarn = isOut && state.role !== 'owner' && mcLimit > 0;
FS.UI.openModal(isOut ? 'কল্যাণ তহবিল থেকে জরুরি সাহায্য ব্যয়' : 'কল্যাণ তহবিলে জমা',
'<label class="field-lbl">' + (isOut ? 'সাহায্যগ্রহীতা সদস্য (ঐচ্ছিক)' : 'সদস্য নির্বাচন (ঐচ্ছিক)') + '</label>' +
'<select id="wf-mem" class="neo-select"><option value="">-- সাধারণ / উল্লেখ নেই --</option>' +
activeMems.map(function(m) { return '<option value="' + FS.esc(m.member_id) + '">' + FS.esc(m.name) + ' (#' + FS.padMemberNo(m.member_no) + ')</option>'; }).join('') +
'</select>' +
'<div class="grid-2">' +
'<div><label class="field-lbl">টাকার পরিমাণ (৳) *</label><input id="wf-amt" type="number" class="neo-input" value="' + (isOut ? '1000' : '100') + '" /></div>' +
'<div><label class="field-lbl">মাধ্যম</label><select id="wf-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select></div>' +
'</div>' +
'<label class="field-lbl">বিবরণ / কারণ *</label>' +
'<input id="wf-note" class="neo-input" placeholder="' + (isOut ? 'যেমন: চিকিৎসা / জরুরি বিপদে সাহায্য' : 'যেমন: মাসিক কল্যাণ চাঁদা') + '" />' +
(needMcWarn ? '<div class="muted" style="margin-top:6px;font-size:11.5px;color:var(--accent);">বিঃদ্রঃ ' + FS.taka(mcLimit) + '+ ব্যয় হলে Owner/অন্য অ্যাডমিনের ২য় অনুমোদন লাগবে।</div>' : '') +
'<button id="btn-wf-save" class="btn ' + (isOut ? 'btn-coral' : 'btn-green') + '" style="width:100%;margin-top:12px;">সংরক্ষণ করুন ✓</button>',
function() {
document.getElementById('btn-wf-save').onclick = async function() {
var amt = Number(document.getElementById('wf-amt').value || 0);
if (amt <= 0) return FS.UI.toast('সঠিক টাকার অঙ্ক দিন');
var acc = document.getElementById('wf-acc').value;
var note = document.getElementById('wf-note').value.trim();
var mid = document.getElementById('wf-mem').value;
if (isOut && amt > (c.welfareBalance || 0)) {
return FS.UI.toast('কল্যাণ তহবিলে পর্যাপ্ত স্থিতি নেই (বর্তমান: ' + FS.taka(c.welfareBalance || 0) + ')');
}
var payload = {
type: isOut ? 'welfare_out' : 'welfare_in',
member_id: mid,
amount: amt,
account_type: acc,
period: FS.curPeriod(),
note: note || (isOut ? 'জরুরি কল্যাণ সাহায্য' : 'কল্যাণ তহবিল জমা')
};
FS.UI.closeModal();
await FS.Sync.enqueue(FS.App.activeSomityId, 'ledger_add', payload);
FS.UI.toast(needMcWarn && amt >= mcLimit ? '২য় অনুমোদনের (Maker-Checker) জন্য পাঠানো হয়েছে ✓' : 'কল্যাণ তহবিল আপডেট হয়েছে ✓');
FS.App.refreshActive(true);
};
}
);
}
if (document.getElementById('btn-wf-in')) document.getElementById('btn-wf-in').onclick = function() { openWelfareModal(false); };
if (document.getElementById('btn-wf-out')) document.getElementById('btn-wf-out').onclick = function() { openWelfareModal(true); };
}
/* ==================== 3. SOCIETY DOCUMENT & DEED VAULT (READ-ONLY FOR MEMBERS) ==================== */
function renderDocumentVault(slot, state, canManage) {
var docs = (state.governance || []).filter(function(r) {
return r.kind === 'doc_vault' && r.status !== 'deleted';
}).slice().sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); });
var filtered = activeDocCat === 'all' ? docs : docs.filter(function(d) {
var m = FS.safeJson ? FS.safeJson(d.meta_json, {}) : {};
return m.category === activeDocCat;
});
slot.innerHTML =
'<div class="neo-card">' +
'<div class="row-between" style="margin-bottom:8px;">' +
'<div><strong>সমিতির ডকুমেন্ট ও দলিল ভল্ট (' + FS.toBn(docs.length) + ')</strong>' +
'<div class="muted">জমির দলিল, নামজারি, নিবন্ধন, লাইসেন্স ও ব্যাংক স্টেটমেন্ট</div></div>' +
(canManage ? '<button id="btn-dv-add" class="btn btn-sm btn-coral">+ নতুন দলিল</button>' : '') +
'</div>' +
'<div class="chip-bar" style="padding:0;">' +
'<button class="chip-btn ' + (activeDocCat === 'all' ? 'active' : '') + '" data-dvcat="all">সব (' + FS.toBn(docs.length) + ')</button>' +
DOC_CATS.map(function(cat) {
return '<button class="chip-btn ' + (activeDocCat === cat ? 'active' : '') + '" data-dvcat="' + FS.esc(cat) + '">' + FS.esc(cat) + '</button>';
}).join('') +
'</div>' +
'</div>' +
(filtered.length === 0
? '<div class="neo-card muted-center">এই ক্যাটাগরিতে এখনো কোনো দলিল বা ডকুমেন্ট যুক্ত করা হয়নি।</div>'
: filtered.map(function(d) {
var meta = FS.safeJson ? FS.safeJson(d.meta_json, {}) : {};
return '<div class="neo-card">' +
'<div class="row-between" style="align-items:flex-start;">' +
'<div>' +
'<div style="font-weight:700;font-size:14.5px;">' + FS.esc(d.title) + '</div>' +
'<div class="muted">' + FS.esc(meta.category || 'দলিল') + ' • নং: ' + FS.esc(d.ref_no || '-') + ' • তারিখ: ' + FS.esc(d.record_date || '-') + '</div>' +
(meta.note ? '<div class="muted" style="margin-top:3px;">' + FS.esc(meta.note) + '</div>' : '') +
'</div>' +
'<span class="badge ' + (meta.visibility === 'committee' ? 'badge-coral' : 'badge-green') + '">' + (meta.visibility === 'committee' ? 'শুধু কমিটি' : 'সবার জন্য ✓') + '</span>' +
'</div>' +
(meta.image_url ? '<div style="margin-top:8px;"><img src="' + FS.esc(meta.image_url) + '" style="width:100%;max-height:170px;object-fit:cover;border-radius:12px;cursor:pointer;" data-dv-img="' + FS.esc(d.gov_id) + '" alt="দলিল" /></div>' : '') +
'<div class="row-gap" style="margin-top:9px;justify-content:flex-end;gap:6px;">' +
(meta.image_url ? '<button class="btn btn-sm btn-blue" data-dv-img="' + FS.esc(d.gov_id) + '">বড় করে দেখুন</button>' : '') +
(meta.doc_url ? '<button class="btn btn-sm btn-gold" data-dv-link="' + FS.esc(meta.doc_url) + '">ড্রাইভ / PDF খুলুন ↗</button>' : '') +
(canManage ? '<button class="btn btn-sm btn-danger" data-dv-del="' + FS.esc(d.gov_id) + '">মুছুন</button>' : '') +
'</div>' +
'</div>';
}).join(''));
slot.querySelectorAll('[data-dvcat]').forEach(function(b) {
b.onclick = function() {
activeDocCat = b.getAttribute('data-dvcat');
renderDocumentVault(slot, state, canManage);
};
});
slot.querySelectorAll('[data-dv-img]').forEach(function(el) {
el.onclick = function() {
var doc = docs.find(function(x) { return x.gov_id === el.getAttribute('data-dv-img'); });
if (!doc) return;
var meta = FS.safeJson ? FS.safeJson(doc.meta_json, {}) : {};
if (FS._ChatActions && typeof FS._ChatActions.openImageLightbox === 'function') {
FS._ChatActions.openImageLightbox(meta.image_url, doc.title, doc.record_date);
} else {
FS.UI.openModal(doc.title, '<img src="' + FS.esc(meta.image_url) + '" style="width:100%;border-radius:12px;" alt="" />');
}
};
});
slot.querySelectorAll('[data-dv-link]').forEach(function(btn) {
btn.onclick = function() {
var url = btn.getAttribute('data-dv-link');
if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') {
global.FriendsBridge.openExternalUrl(url);
} else {
window.open(url, '_blank');
}
};
});
slot.querySelectorAll('[data-dv-del]').forEach(function(btn) {
btn.onclick = function() {
var gid = btn.getAttribute('data-dv-del');
FS.UI.confirmModal('ডকুমেন্ট মুছুন', 'আপনি কি এই দলিলটি ভল্ট থেকে মুছে ফেলতে চান?', 'হ্যাঁ, মুছুন', async function() {
var r = await FS.Api.call('doc_vault_delete', { somity_id: FS.App.activeSomityId, gov_id: gid });
FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
if (r.ok) FS.App.refreshActive(true);
}, true);
};
});
if (document.getElementById('btn-dv-add')) {
document.getElementById('btn-dv-add').onclick = function() {
var imgData = '';
FS.UI.openModal('নতুন দলিল / ডকুমেন্ট সংরক্ষণ',
'<label class="field-lbl">শিরোনাম *</label><input id="dv-title" class="neo-input" placeholder="যেমন: মিরপুর ১০ শতক জমির সাফ-কবলা দলিল" />' +
'<div class="grid-2">' +
'<div><label class="field-lbl">ক্যাটাগরি</label><select id="dv-cat" class="neo-select">' +
DOC_CATS.map(function(c) { return '<option>' + FS.esc(c) + '</option>'; }).join('') +
'</select></div>' +
'<div><label class="field-lbl">দলিল / রেফারেন্স নং</label><input id="dv-ref" class="neo-input" placeholder="যেমন: দলিল-৪৫১২" /></div>' +
'</div>' +
'<div class="grid-2">' +
'<div><label class="field-lbl">তারিখ</label><input id="dv-date" type="date" class="neo-input" value="' + new Date().toISOString().slice(0, 10) + '" /></div>' +
'<div><label class="field-lbl">কারা দেখতে পারবে</label><select id="dv-vis" class="neo-select"><option value="members">সব সদস্য (রিড-অনলি)</option><option value="committee">শুধু অ্যাডমিন ও কমিটি</option></select></div>' +
'</div>' +
'<label class="field-lbl">Google Drive / PDF লিংক (ঐচ্ছিক)</label><input id="dv-url" type="url" class="neo-input" placeholder="https://drive.google.com/..." />' +
'<label class="field-lbl">দলিলের ছবি সংযুক্ত করুন (ঐচ্ছিক, অটো কমপ্রেস)</label><input id="dv-file" type="file" accept="image/*" class="neo-input" />' +
'<img id="dv-prev" class="hidden" style="width:100%;max-height:130px;object-fit:cover;border-radius:10px;margin-top:6px;" alt="" />' +
'<label class="field-lbl">সংক্ষিপ্ত নোট</label><input id="dv-note" class="neo-input" placeholder="যেমন: মূল কপি সভাপতির কাছে সংরক্ষিত" />' +
'<button id="btn-dv-save" class="btn btn-coral" style="width:100%;margin-top:14px;">ভল্টে সংরক্ষণ করুন ✓</button>',
function() {
document.getElementById('dv-file').onchange = async function(e) {
var f = e.target.files && e.target.files[0];
if (!f) return;
imgData = await FS.UI.compressImageFile(f, 380);
var prev = document.getElementById('dv-prev');
prev.src = imgData;
prev.classList.remove('hidden');
FS.UI.toast('দলিলের ছবি কমপ্রেস হয়েছে ✓');
};
document.getElementById('btn-dv-save').onclick = async function() {
var b = document.getElementById('btn-dv-save');
b.disabled = true; b.textContent = 'সংরক্ষণ হচ্ছে...';
var r = await FS.Api.call('doc_vault_save', {
somity_id: FS.App.activeSomityId,
title: document.getElementById('dv-title').value.trim(),
category: document.getElementById('dv-cat').value,
ref_no: document.getElementById('dv-ref').value.trim(),
doc_date: document.getElementById('dv-date').value,
visibility: document.getElementById('dv-vis').value,
doc_url: document.getElementById('dv-url').value.trim(),
image_url: imgData,
note: document.getElementById('dv-note').value.trim()
});
b.disabled = false; b.textContent = 'ভল্টে সংরক্ষণ করুন ✓';
FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
};
}
);
};
}
}
FS._TrustVault = {
renderMakerCheckerQueue: renderMakerCheckerQueue,
renderWelfareFund: renderWelfareFund,
renderDocumentVault: renderDocumentVault
};
})(window);
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
function getUpcomingMeeting(state) {
var list = (state && state.governance || []).filter(function(r) {
return r.kind === 'meeting' && r.status === 'আসন্ন';
}).sort(function(a, b) {
return Number(b.created_at || 0) - Number(a.created_at || 0);
});
return list[0] || null;
}
function summarizeRsvps(meta) {
var rsvps = (meta && meta.rsvps && typeof meta.rsvps === 'object') ? meta.rsvps : {};
var yesList = [], noList = [];
Object.keys(rsvps).forEach(function(k) {
var item = rsvps[k];
if (!item) return;
if (item.status === 'yes') yesList.push(item);
else if (item.status === 'no') noList.push(item);
});
return { yesList: yesList, noList: noList, map: rsvps };
}
/* ==================== 1. UPCOMING MEETING RSVP + ABSENCE REASON + MEMBER QUESTIONS ==================== */
function openAbsenceReasonModal(govId, meetingTitle, existingReason) {
FS.UI.openModal('অনুপস্থিতির কারণ — ' + (meetingTitle || 'সভা'),
'<div class="neo-inset muted" style="margin-bottom:10px;font-size:12px;">মিটিংয়ে উপস্থিত থাকতে না পারলে অনুগ্রহ করে সংক্ষিপ্ত কারণ লিখুন যাতে কমিটি তা রেকর্ড রাখতে পারে।</div>' +
'<label class="field-lbl">থাকতে না পারার কারণ *</label>' +
'<textarea id="mr-reason" class="neo-textarea" rows="3" placeholder="যেমন: জরুরি পারিবারিক কাজ / অফিসের দায়িত্ব / অসুস্থতা">' + FS.esc(existingReason || '') + '</textarea>' +
'<button id="btn-mr-no-save" class="btn btn-coral" style="width:100%;margin-top:12px;">কারণসহ জমা দিন ✓</button>',
function() {
document.getElementById('btn-mr-no-save').onclick = async function() {
var reason = document.getElementById('mr-reason').value.trim();
if (reason.length < 2) return FS.UI.toast('অনুপস্থিতির কারণ লিখুন');
var b = document.getElementById('btn-mr-no-save');
b.disabled = true; b.textContent = 'সংরক্ষণ হচ্ছে...';
var r = await FS.Api.call('meeting_rsvp', {
somity_id: FS.App.activeSomityId,
gov_id: govId,
rsvp_status: 'no',
reason: reason
});
b.disabled = false; b.textContent = 'কারণসহ জমা দিন ✓';
FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
};
}
);
}
function openMeetingDetailsModal(state, meetingRec, canAnswer) {
if (!meetingRec) return;
var meta = FS.safeJson ? FS.safeJson(meetingRec.meta_json, {}) : {};
var rs = summarizeRsvps(meta);
var qs = Array.isArray(meta.questions) ? meta.questions.slice().reverse() : [];
var rsvpDetailHtml =
'<div class="grid-2" style="margin-bottom:8px;">' +
'<div class="neo-inset" style="padding:8px;"><div class="muted">উপস্থিত থাকবেন</div><strong style="color:var(--accent-green);">✓ ' + FS.toBn(rs.yesList.length) + ' জন</strong></div>' +
'<div class="neo-inset" style="padding:8px;"><div class="muted">থাকতে পারবেন না</div><strong style="color:var(--accent);">✕ ' + FS.toBn(rs.noList.length) + ' জন</strong></div>' +
'</div>' +
(rs.yesList.length
? '<div class="neo-inset" style="margin-bottom:8px;font-size:12px;"><strong>উপস্থিত থাকবেন:</strong> ' + rs.yesList.map(function(x) { return FS.esc(x.name); }).join(', ') + '</div>'
: '') +
(rs.noList.length
? '<div class="neo-inset" style="margin-bottom:10px;font-size:12px;"><strong style="color:var(--accent);">অনুপস্থিতির কারণসমূহ:</strong>' +
rs.noList.map(function(x) {
return '<div style="margin-top:4px;border-top:1px dashed rgba(148,163,184,0.25);padding-top:4px;"><strong>' + FS.esc(x.name) + ':</strong> ' + FS.esc(x.reason || '-') + '</div>';
}).join('') +
'</div>'
: '');
var qsHtml = qs.length === 0
? '<div class="neo-inset muted-center" style="font-size:12px;">এখনো কোনো প্রশ্ন বা প্রস্তাবনা জমা পড়েনি।</div>'
: qs.map(function(q) {
return '<div class="neo-inset" style="margin-bottom:7px;font-size:12.5px;">' +
'<div class="row-between"><strong>' + FS.esc(q.name || 'সদস্য') + '</strong><span class="muted" style="font-size:11px;">' + FS.formatDateBn(q.created_at) + '</span></div>' +
'<div style="margin-top:3px;">প্রশ্ন: ' + FS.esc(q.question) + '</div>' +
(q.answer
? '<div style="margin-top:5px;padding-top:4px;border-top:1px dashed rgba(148,163,184,0.3);color:var(--accent-green);"><strong>উত্তর (' + FS.esc(q.answered_by || 'অ্যাডমিন') + '):</strong> ' + FS.esc(q.answer) + '</div>'
: (canAnswer
? '<div class="row-gap" style="margin-top:6px;flex-wrap:nowrap;">' +
'<input class="neo-input" style="flex:1;padding:6px 8px;font-size:12px;" data-mq-ans-inp="' + FS.esc(q.q_id) + '" placeholder="অফিশিয়াল উত্তর লিখুন..." />' +
'<button type="button" class="btn btn-sm btn-green" data-mq-ans-btn="' + FS.esc(q.q_id) + '">উত্তর</button>' +
'</div>'
: '')) +
'</div>';
}).join('');
FS.UI.openModal('মিটিং উপস্থিতি ও প্রশ্ন — ' + (meetingRec.title || 'সভা'),
'<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
'<div><strong>তারিখ:</strong> ' + FS.esc(meetingRec.record_date || '-') + (meta.meet_time ? (' • ' + FS.esc(meta.meet_time)) : '') + '</div>' +
(meta.venue ? '<div><strong>স্থান:</strong> ' + FS.esc(meta.venue) + '</div>' : '') +
(meta.agenda ? '<div class="muted" style="margin-top:3px;">আলোচ্য বিষয়: ' + FS.esc(meta.agenda) + '</div>' : '') +
'</div>' +
rsvpDetailHtml +
'<div style="font-weight:700;margin:10px 0 6px;">অগ্রিম প্রশ্ন ও প্রস্তাবনা (' + FS.toBn(qs.length) + ')</div>' +
'<div class="row-gap" style="margin-bottom:10px;flex-wrap:nowrap;">' +
'<input id="mq-new-inp" class="neo-input" style="flex:1;" placeholder="মিটিংয়ের জন্য আপনার প্রশ্ন বা প্রস্তাবনা লিখুন..." />' +
'<button id="btn-mq-send" class="btn btn-sm btn-coral">পাঠান</button>' +
'</div>' +
'<div style="max-height:38vh;overflow-y:auto;">' + qsHtml + '</div>',
function(root) {
document.getElementById('btn-mq-send').onclick = async function() {
var qTxt = document.getElementById('mq-new-inp').value.trim();
if (qTxt.length < 3) return FS.UI.toast('কমপক্ষে ৩ অক্ষরের প্রশ্ন বা প্রস্তাবনা লিখুন');
var b = document.getElementById('btn-mq-send');
b.disabled = true;
var r = await FS.Api.call('meeting_question_add', {
somity_id: FS.App.activeSomityId,
gov_id: meetingRec.gov_id,
question: qTxt
});
b.disabled = false;
FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
};
root.querySelectorAll('[data-mq-ans-btn]').forEach(function(btn) {
btn.onclick = async function() {
var qid = btn.getAttribute('data-mq-ans-btn');
var inp = root.querySelector('[data-mq-ans-inp="' + qid + '"]');
var ans = inp ? inp.value.trim() : '';
if (!ans) return FS.UI.toast('উত্তর লিখুন');
btn.disabled = true;
var r = await FS.Api.call('meeting_question_add', {
somity_id: FS.App.activeSomityId,
gov_id: meetingRec.gov_id,
q_id: qid,
answer: ans
});
FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
else btn.disabled = false;
};
});
}
);
}
function renderUpcomingMeetingHomeCard(state) {
var rec = getUpcomingMeeting(state);
if (!rec) return '';
var session = FS.Auth ? FS.Auth.getSession() : null;
var myUid = session && session.user ? session.user.user_id : '';
var meta = FS.safeJson ? FS.safeJson(rec.meta_json, {}) : {};
var rs = summarizeRsvps(meta);
var myRsvp = rs.map[myUid] || null;
var qCount = Array.isArray(meta.questions) ? meta.questions.length : 0;
return '<div class="neo-card" style="border-left:4px solid var(--accent-blue);padding:13px;">' +
'<div class="row-between" style="margin-bottom:6px;">' +
'<div><span class="badge badge-blue">আগামী মিটিং / RSVP</span><div style="font-weight:700;font-size:15px;margin-top:4px;">' + FS.esc(rec.title) + '</div></div>' +
'<span class="badge badge-green">✓ ' + FS.toBn(rs.yesList.length) + ' • ✕ ' + FS.toBn(rs.noList.length) + '</span>' +
'</div>' +
'<div class="muted" style="font-size:12px;">📅 ' + FS.esc(rec.record_date || '-') + (meta.meet_time ? (' • ⏰ ' + FS.esc(meta.meet_time)) : '') + (meta.venue ? (' • 📍 ' + FS.esc(meta.venue)) : '') + '</div>' +
(meta.agenda ? '<div class="neo-inset" style="margin-top:7px;padding:8px 10px;font-size:12px;"><strong>আলোচ্য বিষয়:</strong> ' + FS.esc(meta.agenda) + '</div>' : '') +
(myRsvp
? '<div class="muted" style="margin-top:6px;font-size:12px;">আপনার উত্তর: <strong style="color:' + (myRsvp.status === 'yes' ? 'var(--accent-green)' : 'var(--accent)') + ';">' +
(myRsvp.status === 'yes' ? 'উপস্থিত থাকব ✓' : ('থাকতে পারব না — ' + FS.esc(myRsvp.reason || ''))) +
'</strong></div>'
: '') +
'<div class="grid-2" style="gap:7px;margin-top:9px;">' +
'<button id="hm-rsvp-yes" class="btn btn-sm ' + (myRsvp && myRsvp.status === 'yes' ? 'btn-green' : 'btn-blue') + '">উপস্থিত থাকব ✓</button>' +
'<button id="hm-rsvp-no" class="btn btn-sm ' + (myRsvp && myRsvp.status === 'no' ? 'btn-danger' : '') + '">থাকতে পারব না</button>' +
'</div>' +
'<button id="hm-rsvp-qa" class="btn btn-sm btn-gold" style="width:100%;margin-top:7px;">প্রশ্ন / প্রস্তাবনা করুন ও তালিকা দেখুন (' + FS.toBn(qCount) + ')</button>' +
'</div>';
}
function bindUpcomingMeetingHomeCard(container, state) {
var rec = getUpcomingMeeting(state);
if (!rec || !container) return;
var session = FS.Auth ? FS.Auth.getSession() : null;
var myUid = session && session.user ? session.user.user_id : '';
var meta = FS.safeJson ? FS.safeJson(rec.meta_json, {}) : {};
var myRsvp = (meta.rsvps && meta.rsvps[myUid]) || null;
var canAns = ['owner', 'admin'].indexOf(state.role) !== -1;
var yesBtn = document.getElementById('hm-rsvp-yes');
if (yesBtn) {
yesBtn.onclick = async function() {
yesBtn.disabled = true;
var r = await FS.Api.call('meeting_rsvp', {
somity_id: FS.App.activeSomityId,
gov_id: rec.gov_id,
rsvp_status: 'yes'
});
FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
if (r.ok) FS.App.refreshActive(true);
else yesBtn.disabled = false;
};
}
var noBtn = document.getElementById('hm-rsvp-no');
if (noBtn) {
noBtn.onclick = function() {
openAbsenceReasonModal(rec.gov_id, rec.title, myRsvp && myRsvp.status === 'no' ? myRsvp.reason : '');
};
}
var qaBtn = document.getElementById('hm-rsvp-qa');
if (qaBtn) {
qaBtn.onclick = function() { openMeetingDetailsModal(state, rec, canAns); };
}
}
/* ==================== 2. RECEIPT NUMBER AUTHENTICITY VERIFIER ==================== */
function verifyReceiptInState(state, queryStr) {
var q = String(queryStr || '').trim().toUpperCase();
if (!q) return { found: false, error: 'রসিদ নম্বর বা যাচাই কোড (VRF-...) লিখুন' };
var ledger = (state && state.ledger) || [];
var matched = null;
var matchedCode = '';
for (var i = 0; i < ledger.length; i++) {
var tx = ledger[i];
var code = (FS.Reports && typeof FS.Reports.computeReceiptCode === 'function')
? FS.Reports.computeReceiptCode(tx) : '';
if (String(tx.tx_id || '').toUpperCase() === q || (code && code.toUpperCase() === q)) {
matched = tx;
matchedCode = code;
break;
}
}
if (!matched) {
return { found: false, valid: false, message: 'এই রসিদ নম্বর বা কোড সমিতির মূল লেজারে পাওয়া যায়নি (ভুয়া বা অকার্যকর হতে পারে)।' };
}
var isVoided = String(matched.is_voided) === 'yes';
var mem = (state.members || []).find(function(m) { return m.member_id === matched.member_id; });
return {
found: true,
valid: !isVoided,
voided: isVoided,
tx: matched,
code: matchedCode,
member_name: mem ? mem.name : (matched.member_id === '__OTHER_MEMBER__' ? 'সমিতির সদস্য (প্রাইভেসি সুরক্ষিত)' : 'সমিতি অফিস')
};
}
function openReceiptVerifierModal(state) {
FS.UI.openModal('রসিদ নম্বর দিয়ে আসল-নকল যাচাই',
'<div class="neo-inset muted" style="margin-bottom:10px;font-size:12px;">ডিজিটাল রসিদের নম্বর (যেমন: TX_...) অথবা QR-এর নিচের যাচাই কোড (যেমন: VRF-...) দিয়ে তাৎক্ষণিক যাচাই করুন।</div>' +
'<div class="row-gap" style="flex-wrap:nowrap;">' +
'<input id="rv-inp" class="neo-input" style="flex:1;" placeholder="TX_... বা VRF-..." />' +
'<button id="btn-rv-go" class="btn btn-coral">যাচাই</button>' +
'</div>' +
'<div id="rv-out" style="margin-top:12px;"></div>',
function() {
function doVerify() {
var res = verifyReceiptInState(state, document.getElementById('rv-inp').value);
var out = document.getElementById('rv-out');
if (!res.found) {
out.innerHTML = '<div class="neo-inset" style="border-left:4px solid var(--accent);color:var(--accent);font-weight:700;">✕ ' + FS.esc(res.error || res.message) + '</div>';
return;
}
var tx = res.tx;
out.innerHTML =
'<div class="neo-inset" style="border-left:4px solid ' + (res.valid ? '#10B981' : '#DC2626') + ';font-size:12.5px;">' +
'<div class="row-between" style="margin-bottom:6px;">' +
'<strong style="color:' + (res.valid ? 'var(--accent-green)' : 'var(--accent)') + ';">' + (res.valid ? '✓ আসল ও বৈধ রসিদ' : '✕ বাতিলকৃত (Void) রসিদ') + '</strong>' +
'<span class="badge">' + FS.esc(res.code || '-') + '</span>' +
'</div>' +
'<div class="home-hub-line"><span class="muted">রসিদ নং</span><strong>' + FS.esc(tx.tx_id) + '</strong></div>' +
'<div class="home-hub-line"><span class="muted">সদস্য / খাত</span><strong>' + FS.esc(res.member_name) + '</strong></div>' +
'<div class="home-hub-line"><span class="muted">ধরন ও পরিমাণ</span><strong style="color:var(--accent-blue);">' + FS.esc(FS.TX_TYPE_LABELS[tx.type] || tx.type) + ' • ' + FS.taka(tx.amount) + '</strong></div>' +
'<div class="home-hub-line"><span class="muted">তারিখ ও মাধ্যম</span><strong>' + FS.formatDateBn(tx.created_at) + ' • ' + FS.esc(FS.WALLET_LABELS[tx.account_type] || tx.account_type) + '</strong></div>' +
'</div>';
}
document.getElementById('btn-rv-go').onclick = doVerify;
document.getElementById('rv-inp').onkeydown = function(e) { if (e.key === 'Enter') doVerify(); };
}
);
}
/* ==================== 3. OFFLINE LOAN EMI & SAVINGS GOAL CALCULATOR ==================== */
function computeLoanEmi(principal, ratePct, months) {
var p = Math.max(0, Number(principal || 0));
var r = Math.max(0, Number(ratePct || 0));
var n = Math.max(1, Math.round(Number(months || 1)));
var totalProfit = Math.round(p * (r / 100));
var totalPayable = Math.round(p + totalProfit);
var emi = Math.round(totalPayable / n);
return { principal: p, profitRate: r, emiCount: n, totalProfit: totalProfit, totalPayable: totalPayable, monthlyEmi: emi };
}
function openLoanCalculatorModal(state) {
var defInst = Number((state && state.settings && state.settings.installment_amount) || 500);
var unitVal = Number((state && state.settings && state.settings.share_unit_value) || 100000);
FS.UI.openModal('ঋণ ও সঞ্চয় ক্যালকুলেটর (অফলাইন)',
'<div class="neo-inset" style="margin-bottom:12px;">' +
'<strong style="display:block;margin-bottom:6px;">১. ঋণ ও মাসিক কিস্তি (EMI) হিসাব</strong>' +
'<div class="grid-2">' +
'<div><label class="field-lbl">ঋণের আসল (৳)</label><input id="lc-prin" type="number" class="neo-input" value="20000" /></div>' +
'<div><label class="field-lbl">মুনাফার হার (%)</label><input id="lc-rate" type="number" class="neo-input" value="10" /></div>' +
'</div>' +
'<label class="field-lbl">কিস্তির সংখ্যা (মাস)</label><input id="lc-emi" type="number" class="neo-input" value="10" />' +
'<div id="lc-res" class="pay-sim-box" style="margin-top:8px;"></div>' +
'</div>' +
'<div class="neo-inset">' +
'<strong style="display:block;margin-bottom:6px;">২. সঞ্চয় লক্ষ্য ক্যালকুলেটর</strong>' +
'<div class="grid-2">' +
'<div><label class="field-lbl">মাসিক কিস্তি (৳)</label><input id="sc-mo" type="number" class="neo-input" value="' + defInst + '" /></div>' +
'<div><label class="field-lbl">মোট মাস</label><input id="sc-cnt" type="number" class="neo-input" value="12" /></div>' +
'</div>' +
'<div id="sc-res" class="pay-sim-box" style="margin-top:8px;"></div>' +
'</div>',
function() {
function recalc() {
var l = computeLoanEmi(document.getElementById('lc-prin').value, document.getElementById('lc-rate').value, document.getElementById('lc-emi').value);
document.getElementById('lc-res').innerHTML =
'<div class="row-between"><span>মোট মুনাফা:</span><strong>' + FS.taka(l.totalProfit) + '</strong></div>' +
'<div class="row-between"><span>মোট পরিশোধযোগ্য:</span><strong>' + FS.taka(l.totalPayable) + '</strong></div>' +
'<div class="row-between" style="margin-top:3px;"><span>প্রতি কিস্তি (EMI):</span><strong style="color:var(--accent);font-size:15px;">' + FS.taka(l.monthlyEmi) + '</strong></div>';
var mAmt = Math.max(0, Number(document.getElementById('sc-mo').value || 0));
var mCnt = Math.max(1, Number(document.getElementById('sc-cnt').value || 1));
var totSav = Math.round(mAmt * mCnt);
var estSh = unitVal > 0 ? Number((totSav / unitVal).toFixed(2)) : 0;
document.getElementById('sc-res').innerHTML =
'<div class="row-between"><span>' + FS.toBn(mCnt) + ' মাসে মোট সঞ্চয়:</span><strong style="color:var(--accent-green);font-size:15px;">' + FS.taka(totSav) + '</strong></div>' +
'<div class="row-between"><span>আনুমানিক শেয়ার (প্রতি ' + FS.taka(unitVal) + '):</span><strong>' + FS.toBn(estSh) + ' শেয়ার</strong></div>';
}
['lc-prin', 'lc-rate', 'lc-emi', 'sc-mo', 'sc-cnt'].forEach(function(id) {
var el = document.getElementById(id);
if (el) el.oninput = recalc;
});
recalc();
}
);
}
FS._DayTools = {
getUpcomingMeeting: getUpcomingMeeting,
summarizeRsvps: summarizeRsvps,
renderUpcomingMeetingHomeCard: renderUpcomingMeetingHomeCard,
bindUpcomingMeetingHomeCard: bindUpcomingMeetingHomeCard,
openMeetingDetailsModal: openMeetingDetailsModal,
openAbsenceReasonModal: openAbsenceReasonModal,
verifyReceiptInState: verifyReceiptInState,
openReceiptVerifierModal: openReceiptVerifierModal,
computeLoanEmi: computeLoanEmi,
openLoanCalculatorModal: openLoanCalculatorModal
};
})(window);
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
var subView = 'meetings'; // 'meetings' | 'shares' | 'fine' | 'committee' | 'fiscal'
FS.Governance = {
setSubView: function(v) { subView = v || 'meetings'; },
render: function(slot, state) {
var isAdmin = ['owner', 'admin'].indexOf(state.role) !== -1;
var isOwner = state.role === 'owner';
var recs = state.governance || [];
var pendMc = recs.filter(function(r) { return r.kind === 'maker_checker' && r.status === 'pending'; }).length;
slot.innerHTML =
'<div class="chip-bar">' +
'<button class="chip-btn ' + (subView === 'mc' ? 'active' : '') + '" data-gv="mc">অনুমোদন' + (pendMc > 0 ? (' (' + FS.toBn(pendMc) + ')') : '') + '</button>' +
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
if (subView === 'mc' && FS._TrustVault) FS._TrustVault.renderMakerCheckerQueue(body, state);
else if (subView === 'meetings') renderMeetings(body, state, recs, isAdmin);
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
'<select id="ex-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select>' +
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
var logo = await FS.UI.loadImage(st.icon_data_url || './icon-192.png');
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
var seal = await FS.UI.loadImage(st.seal_data_url);
if (seal) ctx.drawImage(seal, 56, 508, 72, 72);
var sig = await FS.UI.loadImage(st.signature_data_url);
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
'<strong>সভা, শিডিউল ও RSVP (' + FS.toBn(list.length) + ')</strong>' +
'<div class="row-gap" style="gap:6px;">' +
'<button id="btn-agm-book" class="btn btn-sm btn-gold">AGM বই PDF</button>' +
(isAdmin ? '<button id="btn-add-meet" class="btn btn-sm btn-coral">+ নতুন সভা</button>' : '') +
'</div>' +
'</div>' +
(list.length === 0
? '<div class="glass-card muted-center">এখনো কোনো সভা বা AGM শিডিউল সংরক্ষণ করা হয়নি।</div>'
: list.map(function(r) {
var m = FS.safeJson(r.meta_json, {});
var rs = FS._DayTools ? FS._DayTools.summarizeRsvps(m) : { yesList: [], noList: [] };
var qCnt = Array.isArray(m.questions) ? m.questions.length : 0;
var bCls = r.status === 'অনুমোদিত' ? 'badge-green' : (r.status === 'প্রত্যাখ্যাত' ? 'badge-coral' : 'badge-blue');
return '<div class="neo-card">' +
'<div class="row-between"><strong>' + FS.esc(r.title) + '</strong><span class="badge ' + bCls + '">' + FS.esc(r.status) + '</span></div>' +
'<div class="muted" style="margin-top:3px;">তারিখ: ' + FS.esc(r.record_date) + (m.meet_time ? (' • ' + FS.esc(m.meet_time)) : '') + (m.venue ? (' • ' + FS.esc(m.venue)) : '') + '</div>' +
'<div class="muted" style="margin-top:2px;">উপস্থিতি: ' + FS.toBn(m.attendance || 0) + ' জন • RSVP (✓' + FS.toBn(rs.yesList.length) + ' / ✕' + FS.toBn(rs.noList.length) + ') • প্রশ্ন: ' + FS.toBn(qCnt) + 'টি</div>' +
(m.agenda ? '<div class="neo-inset" style="margin-top:7px;font-size:12px;"><strong>আলোচ্য বিষয়:</strong> ' + FS.esc(m.agenda) + '</div>' : '') +
(m.decision ? '<div class="neo-inset" style="margin-top:7px;white-space:pre-wrap;font-size:12.5px;">' + FS.esc(m.decision) + '</div>' : '') +
'<div style="text-align:right;margin-top:8px;"><button class="btn btn-sm btn-blue" data-mt-det="' + FS.esc(r.gov_id) + '">উপস্থিতি, কারণ ও প্রশ্ন (' + FS.toBn(qCnt) + ')</button></div>' +
'</div>';
}).join('')
);
if (document.getElementById('btn-agm-book') && FS.Reports && typeof FS.Reports.openAgmReportBookModal === 'function') {
document.getElementById('btn-agm-book').onclick = function() { FS.Reports.openAgmReportBookModal(state); };
}
body.querySelectorAll('[data-mt-det]').forEach(function(btn) {
btn.onclick = function() {
var rec = list.find(function(x) { return x.gov_id === btn.getAttribute('data-mt-det'); });
if (rec && FS._DayTools) FS._DayTools.openMeetingDetailsModal(state, rec, isAdmin);
};
});
if (document.getElementById('btn-add-meet')) {
document.getElementById('btn-add-meet').onclick = function() {
FS.UI.openModal('নতুন সভা শিডিউল / রেজোলিউশন',
'<div class="grid-2">' +
'<div><label class="field-lbl">সভা নম্বর</label><input id="mt-no" class="neo-input" value="AGM-' + FS.toBn(list.length + 1) + '" /></div>' +
'<div><label class="field-lbl">তারিখ</label><input id="mt-date" type="date" class="neo-input" value="' + new Date().toISOString().slice(0, 10) + '" /></div>' +
'</div>' +
'<div class="grid-2">' +
'<div><label class="field-lbl">সময় (ঐচ্ছিক)</label><input id="mt-time" class="neo-input" placeholder="যেমন: রাত ৮:০০" /></div>' +
'<div><label class="field-lbl">স্থান / মাধ্যম</label><input id="mt-venue" class="neo-input" placeholder="যেমন: সমিতি অফিস / অনলাইন" /></div>' +
'</div>' +
'<div class="grid-2">' +
'<div><label class="field-lbl">সভার ধরন</label><select id="mt-type" class="neo-select"><option>মাসিক</option><option>জরুরি</option><option>বার্ষিক সাধারণ সভা (AGM)</option></select></div>' +
'<div><label class="field-lbl">অবস্থা</label><select id="mt-st" class="neo-select"><option value="আসন্ন">আসন্ন (RSVP চালু)</option><option value="অনুমোদিত">অনুমোদিত (সম্পন্ন)</option><option value="খসড়া">খসড়া</option><option value="প্রত্যাখ্যাত">প্রত্যাখ্যাত</option></select></div>' +
'</div>' +
'<div class="grid-2">' +
'<div><label class="field-lbl">উপস্থিত সদস্য (সম্পন্ন হলে)</label><input id="mt-att" type="number" class="neo-input" value="' + (state.members || []).filter(function(x) { return x.status === 'active'; }).length + '" /></div>' +
'<div><label class="field-lbl">প্রস্তাবক ও সমর্থক</label><input id="mt-prop" class="neo-input" placeholder="নাম লিখুন" /></div>' +
'</div>' +
'<label class="field-lbl">আলোচ্য বিষয় (Agenda)</label><input id="mt-agenda" class="neo-input" placeholder="যেমন: নতুন বিনিয়োগ ও বার্ষিক হিসাব অনুমোদন" />' +
'<label class="field-lbl">গৃহীত সিদ্ধান্তসমূহ (সম্পন্ন হলে আবশ্যক)</label><textarea id="mt-dec" class="neo-textarea" rows="3" placeholder="১. ...&#10;২. ..."></textarea>' +
'<button id="btn-mt-save" class="btn btn-coral" style="width:100%;margin-top:14px;">সভা সংরক্ষণ / প্রকাশ করুন ✓</button>',
function() {
document.getElementById('btn-mt-save').onclick = async function() {
var r = await FS.Api.call('meeting_save', {
somity_id: FS.App.activeSomityId,
meet_no: document.getElementById('mt-no').value.trim(),
meet_date: document.getElementById('mt-date').value,
meet_time: document.getElementById('mt-time').value.trim(),
venue: document.getElementById('mt-venue').value.trim(),
meet_type: document.getElementById('mt-type').value,
attendance: Number(document.getElementById('mt-att').value || 0),
proposer: document.getElementById('mt-prop').value.trim(),
status: document.getElementById('mt-st').value,
agenda: document.getElementById('mt-agenda').value.trim(),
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
var m = FS.safeJson(r.meta_json, {});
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
var fyArchives = recs.filter(function(r) { return r.kind === 'fiscal_close'; }).slice().reverse().filter(function(r) {
var m = FS.safeJson(r.meta_json, {});
return !m.unlock && !!m.archive_summary;
});
var curYear = String(new Date().getFullYear());
var calc = FS.LedgerCalc.compute(state);
var fyArchHtml = fyArchives.length ? (
'<div class="neo-card">' +
'<h3 style="margin:0 0 8px;">অর্থবছর আর্কাইভ সারসংক্ষেপ (' + FS.toBn(fyArchives.length) + ')</h3>' +
fyArchives.slice(0, 10).map(function(ar) {
var meta = FS.safeJson(ar.meta_json, {});
var s = meta.archive_summary || {};
return '<div class="neo-inset" style="margin-bottom:8px;padding:10px;font-size:12.5px;">' +
'<div class="row-between"><strong>অর্থবছর ' + FS.toBn(s.fiscal_year || ar.ref_no) + '</strong>' +
'<button class="btn btn-sm btn-blue" data-fy-csv="' + FS.esc(s.fiscal_year || ar.ref_no) + '">CSV ডাউনলোড</button></div>' +
'<div class="muted" style="margin-top:4px;">মোট এন্ট্রি: ' + FS.toBn(s.entry_count || 0) + ' • সঞ্চয় জমা: ' + FS.taka(s.savings_in || 0) + ' • উত্তোলন: ' + FS.taka(s.withdraw_out || 0) + '</div>' +
'<div class="muted" style="margin-top:2px;">মোট আয়: ' + FS.taka(s.income_total || 0) + ' • মোট ব্যয়: ' + FS.taka(s.expense_total || 0) + ' • ক্লোজিং তহবিল: <strong>' + FS.taka(s.closing_balance || 0) + '</strong></div>' +
'</div>';
}).join('') +
'</div>'
) : '';
body.innerHTML =
'<div class="neo-card">' +
'<h3 style="margin:0 0 6px;">অর্থবছর ক্লোজিং, আর্কাইভ ও লক</h3>' +
'<div class="muted" style="margin-bottom:10px;">অর্থবছর লক করলে সেই বছরের পূর্ণ লেজার ড্রাইভে আর্কাইভ হয়ে স্থায়ীভাবে সংরক্ষিত হবে এবং ভুল করে আর পরিবর্তন করা যাবে না।</div>' +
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
fyArchHtml +
'<div class="neo-card">' +
'<h3 style="margin:0 0 8px;">বিদায়ী সদস্যদের ডিজিটাল NOC আর্কাইভ (' + FS.toBn(nocs.length) + ')</h3>' +
(nocs.length === 0
? '<div class="muted-center">সদস্য ট্যাবে গিয়ে যেকোনো সদস্যের "ম্যানেজ → বিদায় সেটেলমেন্ট (NOC)" থেকে নিষ্পত্তি করলে এখানে NOC সনদ সংরক্ষিত থাকবে।</div>'
: nocs.map(function(n) {
var meta = FS.safeJson(n.meta_json, {});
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
body.querySelectorAll('[data-fy-csv]').forEach(function(b) {
b.onclick = function() {
var yr = b.getAttribute('data-fy-csv');
var rows = [['তারিখ', 'পিরিয়ড', 'খাত', 'সদস্য আইডি', 'টাকা', 'মাধ্যম', 'নোট']];
(state.ledger || []).forEach(function(tx) {
if (String(tx.is_voided) === 'yes') return;
if (FS.normalizePeriod(tx.period || '').slice(0, 4) !== yr) return;
rows.push([FS.formatDateBn(tx.created_at), tx.period || '', FS.TX_TYPE_LABELS[tx.type] || tx.type, tx.member_id || 'অফিস', Number(tx.amount || 0), FS.WALLET_LABELS[tx.account_type] || tx.account_type, tx.note || '']);
});
if (global.OfflineXlsx && typeof global.OfflineXlsx.exportCsv === 'function') {
global.OfflineXlsx.exportCsv('Ledger_Archive_' + yr + '.csv', rows);
FS.UI.toast('অর্থবছর ' + FS.toBn(yr) + ' আর্কাইভ CSV ডাউনলোড হয়েছে ✓');
}
};
});
body.querySelectorAll('[data-open-noc]').forEach(function(b) {
b.onclick = function() {
var rec = nocs.find(function(x) { return x.gov_id === b.getAttribute('data-open-noc'); });
if (!rec) return;
var meta = FS.safeJson(rec.meta_json, {});
FS.Governance.openNocCertificateModal(state, meta);
};
});
}
})(window);
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
/* ==================== 2. TWO-WAY LOANS (GIVEN & TAKEN), GUARANTORS & EMI CHECKLIST ==================== */
function renderLoans(slot, state, isStaff, isCashierPlus) {
var calc = FS.LedgerCalc.compute(state);
var memMap = {};
(state.members || []).forEach(function(m) { memMap[m.member_id] = m; });
var loans = (state.loans || []).slice().sort(function(a, b) { return Number(b.disbursed_at) - Number(a.disbursed_at); });
var pendingLReqs = (state.loan_requests || []).filter(function(r) { return r.status === 'pending' || r.status === 'awaiting_guarantor'; })
.sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); });
var lrQueueHtml = pendingLReqs.length ? (
'<div class="neo-card" style="border-left:4px solid var(--accent-blue);padding:13px;">' +
'<div class="row-between" style="margin-bottom:8px;"><strong>সদস্যদের ঋণ আবেদন (' + FS.toBn(pendingLReqs.length) + ')</strong><span class="badge badge-blue">পর্যালোচনা</span></div>' +
pendingLReqs.map(function(lr) {
var isWaitG = lr.status === 'awaiting_guarantor';
var gTxt = lr.guarantor_name
? ('জামিনদার: ' + FS.esc(lr.guarantor_name) + ' (' + (lr.guarantor_status === 'accepted' ? 'সম্মত ✓' : (lr.guarantor_status === 'pending' ? 'সম্মতি বাকি' : 'অফলাইন')) + ')')
: 'জামিনদার: নেই';
return '<div class="neo-inset" style="margin-bottom:8px;padding:10px;font-size:12.5px;">' +
'<div class="row-between"><strong>' + FS.esc(lr.member_name) + ' • ' + FS.taka(lr.amount) + '</strong>' +
'<span class="badge ' + (isWaitG ? 'badge-coral' : 'badge-green') + '">' + (isWaitG ? 'জামিনদার বাকি' : 'অনুমোদনের অপেক্ষায়') + '</span></div>' +
'<div class="muted" style="margin-top:3px;">কিস্তি: ' + FS.toBn(lr.emi_count) + 'টি • ' + gTxt + '</div>' +
'<div class="muted" style="margin-top:2px;">কারণ: ' + FS.esc(lr.purpose || '-') + '</div>' +
(isCashierPlus
? '<div class="row-gap" style="margin-top:8px;justify-content:flex-end;">' +
(!isWaitG ? '<button class="btn btn-sm btn-green" data-lr-app="' + FS.esc(lr.lreq_id) + '" data-lr-amt="' + Number(lr.amount || 0) + '" data-lr-emi="' + Number(lr.emi_count || 10) + '" data-lr-name="' + FS.esc(lr.member_name) + '">অনুমোদন ও বিতরণ</button>' : '') +
'<button class="btn btn-sm btn-danger" data-lr-rej="' + FS.esc(lr.lreq_id) + '">বাতিল</button>' +
'</div>'
: '') +
'</div>';
}).join('') +
'</div>'
) : '';
slot.innerHTML = lrQueueHtml +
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
var lm = FS.safeJson(ln.meta_json, {});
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
'<div><label class="field-lbl">অ্যাকাউন্ট মাধ্যম</label><select id="al-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select></div>' +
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
'<label class="field-lbl">মাধ্যম</label><select id="ar-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select>' +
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
slot.querySelectorAll('[data-lr-app]').forEach(function(b) {
b.onclick = function() {
var lrId = b.getAttribute('data-lr-app');
var defAmt = Number(b.getAttribute('data-lr-amt') || 0);
var defEmi = Number(b.getAttribute('data-lr-emi') || 10);
var mName = b.getAttribute('data-lr-name') || 'সদস্য';
FS.UI.openModal('ঋণ অনুমোদন ও বিতরণ — ' + mName,
'<div class="grid-2">' +
'<div><label class="field-lbl">অনুমোদিত আসল (৳)</label><input id="lra-amt" type="number" class="neo-input" value="' + defAmt + '" /></div>' +
'<div><label class="field-lbl">মুনাফার হার (%)</label><input id="lra-rate" type="number" class="neo-input" value="10" /></div>' +
'</div>' +
'<div class="grid-2">' +
'<div><label class="field-lbl">কিস্তি সংখ্যা (EMI)</label><input id="lra-emi" type="number" class="neo-input" value="' + defEmi + '" /></div>' +
'<div><label class="field-lbl">বিতরণ ওয়ালেট</label><select id="lra-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select></div>' +
'</div>' +
'<label class="field-lbl">অ্যাডমিন নোট (ঐচ্ছিক)</label><input id="lra-note" class="neo-input" placeholder="অনুমোদিত" />' +
'<button id="btn-lra-go" class="btn btn-green" style="width:100%;margin-top:14px;">অনুমোদন ও টাকা বিতরণ করুন ✓</button>',
function() {
document.getElementById('btn-lra-go').onclick = async function() {
var btn = document.getElementById('btn-lra-go');
btn.disabled = true; btn.textContent = 'বিতরণ হচ্ছে...';
var r = await FS.Api.call('loan_req_review', {
somity_id: FS.App.activeSomityId, lreq_id: lrId, decision: 'approve',
principal: Number(document.getElementById('lra-amt').value || defAmt),
profit_rate: Number(document.getElementById('lra-rate').value || 0),
emi_count: Number(document.getElementById('lra-emi').value || defEmi),
account_type: document.getElementById('lra-acc').value,
admin_note: document.getElementById('lra-note').value.trim()
});
btn.disabled = false; btn.textContent = 'অনুমোদন ও টাকা বিতরণ করুন ✓';
FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
};
}
);
};
});
slot.querySelectorAll('[data-lr-rej]').forEach(function(b) {
b.onclick = function() {
var lrId = b.getAttribute('data-lr-rej');
FS.UI.confirmModal('ঋণ আবেদন বাতিল', 'আপনি কি এই ঋণের আবেদনটি বাতিল করতে চান?', 'হ্যাঁ, বাতিল করুন', async function() {
var r = await FS.Api.call('loan_req_review', { somity_id: FS.App.activeSomityId, lreq_id: lrId, decision: 'reject' });
FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
if (r.ok) FS.App.refreshActive(true);
}, true);
};
});
}
function renderMemberOwnLoans(slot, state) {
var session = FS.Auth.getSession();
var uid = session && session.user ? session.user.user_id : '';
var myMem = (state.members || []).find(function(m) { return m.user_id === uid && m.status === 'active'; });
var myLoans = myMem ? (state.loans || []).filter(function(ln) { return ln.member_id === myMem.member_id; }) : [];
var allLReqs = (state.loan_requests || []).slice().sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); });
var myGuarReqs = allLReqs.filter(function(r) { return r.guarantor_user_id === uid && r.guarantor_status === 'pending' && r.status === 'awaiting_guarantor'; });
var myOwnReqs = allLReqs.filter(function(r) { return r.user_id === uid; });
var isZeroShare = myMem && myMem.shares !== undefined && myMem.shares !== '' && Number(myMem.shares) === 0;
var guarHtml = myGuarReqs.map(function(gr) {
return '<div class="glass-card" style="border-left:4px solid #F59E0B;padding:12px 14px;margin-bottom:12px;">' +
'<div class="row-between"><span class="badge badge-coral">জামিনদার সম্মতি অনুরোধ</span><span class="muted">' + FS.formatDateBn(gr.created_at) + '</span></div>' +
'<div style="font-weight:700;margin-top:6px;">' + FS.esc(gr.member_name) + ' — ' + FS.taka(gr.amount) + ' (' + FS.toBn(gr.emi_count) + ' কিস্তি)</div>' +
'<div class="muted" style="margin-top:3px;">কারণ: ' + FS.esc(gr.purpose || '-') + '</div>' +
'<div class="grid-2" style="gap:8px;margin-top:10px;">' +
'<button class="btn btn-sm btn-green" data-gr-act="accept" data-gr-id="' + FS.esc(gr.lreq_id) + '">জামিনদার সম্মতি দিন ✓</button>' +
'<button class="btn btn-sm btn-danger" data-gr-act="decline" data-gr-id="' + FS.esc(gr.lreq_id) + '">বাতিল</button>' +
'</div>' +
'</div>';
}).join('');
var reqsHtml = myOwnReqs.length ? (
'<div class="neo-card" style="padding:12px 14px;">' +
'<strong style="display:block;margin-bottom:8px;">আমার ঋণ আবেদনসমূহ (' + FS.toBn(myOwnReqs.length) + ')</strong>' +
myOwnReqs.slice(0, 6).map(function(rq) {
var stLbl = rq.status === 'awaiting_guarantor' ? 'জামিনদার অপেক্ষায়'
: (rq.status === 'pending' ? 'অ্যাডমিন অনুমোদনের অপেক্ষায়'
: (rq.status === 'approved' ? 'অনুমোদিত ✓' : (rq.status === 'cancelled' ? 'বাতিলকৃত' : 'বাতিল')));
var stCls = rq.status === 'approved' ? 'badge-green' : ((rq.status === 'rejected' || rq.status === 'cancelled') ? 'badge-coral' : 'badge-blue');
var canCancel = rq.status === 'pending' || rq.status === 'awaiting_guarantor';
return '<div class="neo-inset" style="margin-bottom:7px;padding:9px;font-size:12.5px;">' +
'<div class="row-between"><strong>' + FS.taka(rq.amount) + ' (' + FS.toBn(rq.emi_count) + ' কিস্তি)</strong><span class="badge ' + stCls + '">' + stLbl + '</span></div>' +
'<div class="muted" style="margin-top:2px;">' + FS.esc(rq.purpose || '-') + (rq.guarantor_name ? (' • জামিনদার: ' + FS.esc(rq.guarantor_name)) : '') + '</div>' +
(rq.admin_note ? '<div class="muted" style="margin-top:2px;">নোট: ' + FS.esc(rq.admin_note) + '</div>' : '') +
(canCancel ? '<div style="text-align:right;margin-top:6px;"><button type="button" class="btn btn-sm btn-danger" data-mlr-cancel="' + FS.esc(rq.lreq_id) + '">আবেদন বাতিল করুন</button></div>' : '') +
'</div>';
}).join('') +
'</div>'
) : '';
var applyBtnHtml = (myMem && !isZeroShare)
? '<button id="btn-mem-loan-apply" class="btn btn-coral" style="width:100%;margin-bottom:12px;">' + FSIcons.svg('plus', 15) + ' নতুন ঋণের আবেদন করুন</button>'
: '';
var loansHtml = !myLoans.length
? '<div class="neo-card muted-center">আপনার নামে বর্তমানে কোনো চলমান ঋণ নেই ✓</div>'
: myLoans.map(function(ln) {
var totalDue = Math.round(Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100));
var paid = Math.round(Number(ln.paid_amount || 0));
var rem = Math.max(0, totalDue - paid);
var pct = totalDue > 0 ? Math.min(100, Math.round((paid / totalDue) * 100)) : 0;
var emi = Math.round(totalDue / Math.max(1, Number(ln.emi_count || 1)));
return '<div class="neo-card">' +
'<div class="row-between"><strong>ঋণ নং: ' + FS.esc(ln.loan_id) + '</strong>' +
'<span class="badge ' + (ln.status === 'closed' ? 'badge-green' : 'badge-coral') + '">' + (ln.status === 'closed' ? 'পরিশোধিত ✓' : 'চলমান') + '</span></div>' +
'<div class="muted" style="margin:6px 0;">আসল: ' + FS.taka(ln.principal) + ' • মুনাফা: ' + FS.toBn(ln.profit_rate) + '% • মোট: ' + FS.taka(totalDue) + ' • কিস্তি: ' + FS.taka(emi) + '</div>' +
'<div class="neo-prog-track"><div class="neo-prog-fill" style="width:' + pct + '%;"></div></div>' +
'<div class="row-between" style="margin-top:8px;"><span class="muted">পরিশোধ: ' + FS.taka(paid) + '</span><strong style="color:var(--accent);">বাকি: ' + FS.taka(rem) + '</strong></div>' +
'</div>';
}).join('');
slot.innerHTML = guarHtml + applyBtnHtml + reqsHtml + loansHtml;
slot.querySelectorAll('[data-mlr-cancel]').forEach(function(b) {
b.onclick = function() {
var lid = b.getAttribute('data-mlr-cancel');
FS.UI.confirmModal('ঋণ আবেদন বাতিল', 'আপনি কি আপনার এই পেন্ডিং ঋণ আবেদনটি বাতিল করতে চান?', 'হ্যাঁ, বাতিল করুন', async function() {
var r = await FS.Api.call('loan_req_cancel', { somity_id: FS.App.activeSomityId, lreq_id: lid });
FS.UI.toast(r.ok ? r.message : (r.error || 'বাতিল করতে ব্যর্থ'));
if (r.ok) FS.App.refreshActive(true);
}, true);
};
});
slot.querySelectorAll('[data-gr-act]').forEach(function(b) {
b.onclick = async function() {
b.disabled = true;
var r = await FS.Api.call('loan_req_guarantor', {
somity_id: FS.App.activeSomityId,
lreq_id: b.getAttribute('data-gr-id'),
decision: b.getAttribute('data-gr-act')
});
FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
if (r.ok) FS.App.refreshActive(true);
else b.disabled = false;
};
});
if (document.getElementById('btn-mem-loan-apply')) {
document.getElementById('btn-mem-loan-apply').onclick = function() {
var otherMems = (state.members || []).filter(function(m) { return m.status === 'active' && m.member_id !== myMem.member_id; });
var gOpts = '<option value="">-- জামিনদার ছাড়া (ঐচ্ছিক) --</option>' + otherMems.map(function(m) {
return '<option value="' + FS.esc(m.member_id) + '">' + FS.esc(m.name) + ' (#' + FS.esc(FS.padMemberNo(m.member_no)) + ')</option>';
}).join('');
FS.UI.openModal('নতুন ঋণের আবেদন',
'<div class="grid-2">' +
'<div><label class="field-lbl">ঋণের পরিমাণ (৳) *</label><input id="mlr-amt" type="number" class="neo-input" placeholder="10000" /></div>' +
'<div><label class="field-lbl">কিস্তির সংখ্যা (EMI)</label><input id="mlr-emi" type="number" class="neo-input" value="10" /></div>' +
'</div>' +
'<label class="field-lbl">জামিনদার নির্বাচন (ঐচ্ছিক — অ্যাপ ইউজার হলে তাঁর সম্মতি লাগবে)</label>' +
'<select id="mlr-guar" class="neo-select">' + gOpts + '</select>' +
'<label class="field-lbl">ঋণের কারণ / উদ্দেশ্য *</label>' +
'<textarea id="mlr-purp" class="neo-textarea" rows="2" placeholder="যেমন: ব্যবসা সম্প্রসারণ / জরুরি প্রয়োজন"></textarea>' +
'<button id="btn-mlr-send" class="btn btn-coral" style="width:100%;margin-top:14px;">ঋণের আবেদন পাঠান</button>',
function() {
document.getElementById('btn-mlr-send').onclick = async function() {
var b = document.getElementById('btn-mlr-send');
b.disabled = true; b.textContent = 'পাঠানো হচ্ছে...';
var r = await FS.Api.call('loan_req_submit', {
somity_id: FS.App.activeSomityId,
amount: Number(document.getElementById('mlr-amt').value || 0),
emi_count: Number(document.getElementById('mlr-emi').value || 10),
guarantor_member_id: document.getElementById('mlr-guar').value,
purpose: document.getElementById('mlr-purp').value.trim()
});
b.disabled = false; b.textContent = 'ঋণের আবেদন পাঠান';
FS.UI.toast(r.ok ? r.message : (r.error || 'আবেদন ব্যর্থ'));
if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
};
}
);
};
}
}
FS._LedgerLoans = {
renderLoans: renderLoans,
renderMemberOwnLoans: renderMemberOwnLoans
};
})(window);
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
var selectedCalDay = null;
/* ==================== 3. CALENDAR REPORT & EXCEL / PDF EXPORTS ==================== */
function renderCalendarAndReports(slot, state) {
var parts = (FS.Ledger.getSelectedPeriod() || FS.curPeriod()).split('-');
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
var isOut = ['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'transfer_out', 'asset_invest', 'invest_loss', 'welfare_out', 'dividend_cash'].indexOf(t.type) !== -1;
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
'<input id="cal-month" type="month" class="neo-input" value="' + FS.esc(FS.Ledger.getSelectedPeriod()) + '" style="width:148px;padding:7px 10px;font-size:12.5px;" />' +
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
FS.Ledger.setSelectedPeriod(e.target.value || FS.curPeriod());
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
'<td><strong>' + FS.taka(prin + divEarned) + '</strong><div class="muted">সম্ভাব্য: +' + FS.taka(estDiv) + '</div>' +
(isAdmin
? '<select class="neo-select" style="padding:3px 5px;font-size:11px;margin-top:4px;" data-div-mode="' + FS.esc(m.member_id) + '">' +
'<option value="reinvest">মূলধনে যোগ</option>' +
'<option value="cash">নগদ উত্তোলন</option>' +
'</select>'
: '') +
'</td>' +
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
? '<div class="grid-2" style="margin-bottom:8px;">' +
'<div><label class="field-lbl">সবার ডিফল্ট বণ্টন মোড</label><select id="div-global-mode" class="neo-select"><option value="reinvest">মূলধনে যোগ (Reinvest → শেয়ার বৃদ্ধি)</option><option value="cash">নগদ উত্তোলন (ক্যাশ/ব্যাংক থেকে পরিশোধ)</option></select></div>' +
'<div><label class="field-lbl">নগদ পরিশোধের ওয়ালেট</label><select id="div-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select></div>' +
'</div>' +
'<div class="row-gap">' +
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
(function() {
var checks = (FS.ProTools && typeof FS.ProTools.runValidationChecks === 'function') ? FS.ProTools.runValidationChecks(state) : [];
if (!checks.length) return '';
var allOk = checks.every(function(x) { return x.ok; });
return '<div class="neo-card">' +
'<div class="row-between" style="margin-bottom:8px;">' +
'<div><h3 style="margin:0;">স্বয়ংক্রিয় ৫-পয়েন্ট হিসাব যাচাই</h3><div class="muted">গাণিতিক ও ডেটা অখণ্ডতা চেকলিস্ট</div></div>' +
'<span class="badge ' + (allOk ? 'badge-green' : 'badge-coral') + '">' + (allOk ? '৫/৫ ঠিক ✓' : 'সতর্কতা') + '</span>' +
'</div>' +
checks.map(function(ck) {
return '<div class="audit-check-row">' +
'<span>' + FS.esc(ck.label) + '</span>' +
'<strong style="color:' + (ck.ok ? 'var(--accent-green)' : 'var(--accent)') + ';">' + FS.esc(ck.detail) + '</strong>' +
'</div>';
}).join('') +
'</div>';
})() +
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
if (document.getElementById('div-global-mode')) {
document.getElementById('div-global-mode').onchange = function(e) {
var v = e.target.value;
slot.querySelectorAll('[data-div-mode]').forEach(function(sel) { sel.value = v; });
};
}
if (document.getElementById('btn-div-run')) {
document.getElementById('btn-div-run').onclick = function() {
var ps = Number(document.getElementById('div-per-share').value || 0);
if (ps <= 0) return FS.UI.toast('প্রতি শেয়ারের লভ্যাংশ ০-এর বেশি দিন');
var gMode = document.getElementById('div-global-mode') ? document.getElementById('div-global-mode').value : 'reinvest';
var divAcc = document.getElementById('div-acc') ? document.getElementById('div-acc').value : 'cash';
var memModes = {};
var reinCnt = 0, cashCnt = 0;
slot.querySelectorAll('[data-div-mode]').forEach(function(sel) {
var mv = sel.value || gMode;
memModes[sel.getAttribute('data-div-mode')] = mv;
if (mv === 'cash') cashCnt++; else reinCnt++;
});
FS.UI.confirmModal('লভ্যাংশ বণ্টন নিশ্চিত করুন',
'প্রতি শেয়ারে ' + FS.taka(ps) + ' হারে বণ্টন হবে (মূলধনে যোগ: ' + FS.toBn(reinCnt) + ' জন, নগদ উত্তোলন: ' + FS.toBn(cashCnt) + ' জন)। আপনি কি নিশ্চিত?',
'হ্যাঁ, বণ্টন করুন',
async function() {
await FS.Sync.enqueue(FS.App.activeSomityId, 'dividend_distribute', {
per_share_amount: ps,
period: FS.curPeriod(),
mode: gMode,
account_type: divAcc,
member_modes: memModes
});
FS.UI.toast('লভ্যাংশ বণ্টন সম্পন্ন (মূলধনে যোগ ও নগদ উত্তোলন সমন্বিত) ✓');
FS.App.refreshActive(false);
}, false
);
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
/* ==================== CLEAN 2-TAB MEMBER VIEWS (আমার পাসবই & আমার ঋণ) ==================== */
function renderMemberOwnPassbook(slot, state) {
var session = FS.Auth.getSession();
var uid = session && session.user ? session.user.user_id : '';
var myMem = (state.members || []).find(function(m) { return m.user_id === uid; });
if (!myMem) {
slot.innerHTML = '<div class="neo-card muted-center">আপনার সদস্য প্রোফাইল পাওয়া যায়নি।</div>';
return;
}
var ms = FS.SmartPay ? FS.SmartPay.computeMemberStatus(state, myMem) : null;
var myTxs = (state.ledger || []).filter(function(t) {
return t.member_id === myMem.member_id && String(t.is_voided) !== 'yes';
}).sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); });
var totalIn = 0, totalOut = 0;
myTxs.forEach(function(t) {
var a = Number(t.amount || 0);
if (['installment', 'deposit', 'onetime_capital', 'dividend'].indexOf(t.type) !== -1) totalIn += a;
else if (t.type === 'withdraw') totalOut += a;
});
var netBal = totalIn - totalOut;
slot.innerHTML =
'<div class="neo-card">' +
'<div class="row-between" style="margin-bottom:8px;">' +
'<div><strong>' + FS.esc(myMem.name) + '</strong> <span class="muted">#' + FS.esc(FS.padMemberNo(myMem.member_no)) + '</span></div>' +
'<span class="badge badge-green">স্থিতি: ' + FS.taka(netBal) + '</span>' +
'</div>' +
'<div class="grid-2" style="margin-bottom:10px;">' +
'<div class="neo-inset" style="padding:9px;"><div class="muted">মোট জমা</div><strong style="color:var(--accent-green);">' + FS.taka(totalIn) + '</strong></div>' +
'<div class="neo-inset" style="padding:9px;"><div class="muted">পরিশোধিত মাস</div><strong style="font-size:12.5px;">' + FS.esc(ms ? ms.paidThroughLabel : '-') + '</strong></div>' +
'</div>' +
'<div class="grid-2" style="gap:7px;">' +
'<button id="mb-self-pay" class="btn btn-sm btn-coral">' + FSIcons.svg('plus', 14) + ' কিস্তি পাঠান</button>' +
'<button id="mb-full-pb" class="btn btn-sm btn-blue">' + FSIcons.svg('book', 14) + ' PDF / WhatsApp</button>' +
'</div>' +
'</div>' +
'<div class="neo-card">' +
'<h3 style="margin:0 0 8px;">আমার লেনদেন ইতিহাস (' + FS.toBn(myTxs.length) + ')</h3>' +
(myTxs.length === 0
? '<div class="muted-center">এখনো আপনার কোনো লেনদেন যুক্ত হয়নি।</div>'
: myTxs.map(function(tx) {
var isOut = tx.type === 'withdraw' || tx.type === 'loan_disburse';
return '<div class="matrix-row">' +
'<div><strong>' + FS.esc(FS.TX_TYPE_LABELS[tx.type] || tx.type) + '</strong>' +
'<div class="muted">' + FS.formatDateBn(tx.created_at) + ' • ' + FS.esc(FS.WALLET_LABELS[tx.account_type] || tx.account_type) + (tx.period ? ' • ' + FS.toBn(tx.period) : '') + '</div></div>' +
'<div style="text-align:right;">' +
'<div style="font-weight:700;color:' + (isOut ? 'var(--accent)' : 'var(--accent-green)') + ';">' + (isOut ? '- ' : '+ ') + FS.taka(tx.amount) + '</div>' +
'<button class="btn btn-sm" style="padding:3px 8px;margin-top:3px;font-size:10.5px;" data-mpb-rcpt="' + FS.esc(tx.tx_id) + '">রসিদ</button>' +
'</div>' +
'</div>';
}).join('')
) +
'</div>';
if (document.getElementById('mb-self-pay')) document.getElementById('mb-self-pay').onclick = function() { FS.SmartPay.openSelfPayModal(state); };
if (document.getElementById('mb-full-pb') && FS.MembersPolicy) {
document.getElementById('mb-full-pb').onclick = function() { FS.MembersPolicy.openDigitalPassbook(state, myMem.member_id); };
}
slot.querySelectorAll('[data-mpb-rcpt]').forEach(function(b) {
b.onclick = function() {
var tx = myTxs.find(function(x) { return x.tx_id === b.getAttribute('data-mpb-rcpt'); });
if (tx && FS.Reports) FS.Reports.openReceiptModal(state, tx);
};
});
}
FS._LedgerSchemes = {
renderCalendarAndReports: renderCalendarAndReports,
renderTanSomity: renderTanSomity,
renderDpsFdr: renderDpsFdr,
renderOfficerHandover: renderOfficerHandover,
renderDividendAndAudit: renderDividendAndAudit,
renderMemberOwnPassbook: renderMemberOwnPassbook
};
})(window);
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
var activeSub = 'tx';
var txViewMode = 'history'; // 'history' | 'matrix'
var walletFilter = 'all';
var txSearchQuery = '';
var txYearFilter = 'all';
var txPageLimit = 80;
var selectedPeriod = FS.curPeriod();
FS.Ledger = {
setSubTab: function(sub) { activeSub = sub || 'tx'; },
getSelectedPeriod: function() { return selectedPeriod; },
setSelectedPeriod: function(p) { selectedPeriod = p || FS.curPeriod(); },
render: function(container, state) {
if (FS.isMemberViewActive(state)) {
if (activeSub !== 'my_passbook' && activeSub !== 'my_loans') activeSub = 'my_passbook';
var returnAdminBar = state.role !== 'member'
? '<div class="glass-card row-between" style="padding:9px 12px;margin-bottom:10px;border-left:4px solid var(--accent-blue);">' +
'<span style="font-size:12.5px;font-weight:700;">আমার সদস্য ভিউ চালু আছে</span>' +
'<button id="btn-lg-back-admin" class="btn btn-sm btn-coral">অ্যাডমিন প্যানেল</button>' +
'</div>'
: '';
container.innerHTML =
returnAdminBar +
'<div class="seg-tabs">' +
'<button class="seg-tab ' + (activeSub === 'my_passbook' ? 'active' : '') + '" data-lt="my_passbook">আমার পাসবই</button>' +
'<button class="seg-tab ' + (activeSub === 'my_loans' ? 'active' : '') + '" data-lt="my_loans">আমার ঋণ</button>' +
'</div>' +
'<div id="ledger-slot"></div>';
if (document.getElementById('btn-lg-back-admin')) {
document.getElementById('btn-lg-back-admin').onclick = function() {
FS.setWorkspaceView('admin');
FS.Ledger.render(container, state);
};
}
container.querySelectorAll('[data-lt]').forEach(function(b) {
b.onclick = function() {
activeSub = b.getAttribute('data-lt');
FS.Ledger.render(container, state);
};
});
var mSlot = document.getElementById('ledger-slot');
if (activeSub === 'my_loans') FS._LedgerLoans.renderMemberOwnLoans(mSlot, state);
else FS._LedgerSchemes.renderMemberOwnPassbook(mSlot, state);
return;
}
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
if (mods.welfare_fund) tabs.push(['welfare', 'কল্যাণ তহবিল']);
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
else if (activeSub === 'loans') FS._LedgerLoans.renderLoans(slot, state, isStaff, isCashierPlus);
else if (activeSub === 'bankinvest' && FS.BankInvest) FS.BankInvest.render(slot, state);
else if (activeSub === 'gov' && FS.Governance) FS.Governance.render(slot, state);
else if (activeSub === 'calendar') FS._LedgerSchemes.renderCalendarAndReports(slot, state);
else if (activeSub === 'tan') FS._LedgerSchemes.renderTanSomity(slot, state, isAdmin);
else if (activeSub === 'dpsfdr') FS._LedgerSchemes.renderDpsFdr(slot, state, isStaff);
else if (activeSub === 'welfare' && FS._TrustVault) FS._TrustVault.renderWelfareFund(slot, state, isStaff, isAdmin);
else if (activeSub === 'officer') FS._LedgerSchemes.renderOfficerHandover(slot, state, isStaff);
else FS._LedgerSchemes.renderDividendAndAudit(slot, state, isAdmin);
},
openBulkCollectModal: function(state, prePeriod) {
var per = FS.normalizePeriod(prePeriod || FS.curPeriod());
var lockedYrs = (state.settings && Array.isArray(state.settings.locked_years)) ? state.settings.locked_years : [];
if (lockedYrs.indexOf(per.slice(0, 4)) !== -1) {
return FS.UI.toast('অর্থবছর ' + FS.toBn(per.slice(0, 4)) + ' লক করা আছে!');
}
FS.UI.openModal('বাল্ক কিস্তি আদায় (মিটিং কালেকশন)',
'<div class="grid-2">' +
'<div><label class="field-lbl">আদায়ের মাস</label><input id="bkc-per" type="month" class="neo-input" value="' + FS.esc(per) + '" /></div>' +
'<div><label class="field-lbl">ওয়ালেট মাধ্যম</label><select id="bkc-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select></div>' +
'</div>' +
'<div class="row-between" style="margin:10px 0 6px;">' +
'<label class="row-gap" style="cursor:pointer;font-weight:700;font-size:12.5px;"><input type="checkbox" id="bkc-all" checked /> <span>বকেয়া সবাইকে সিলেক্ট করুন</span></label>' +
'<span id="bkc-sum-badge" class="badge badge-green">৳ ০</span>' +
'</div>' +
'<div id="bkc-list" style="max-height:44vh;overflow-y:auto;"></div>' +
'<label class="field-lbl">সাধারণ নোট (ঐচ্ছিক)</label><input id="bkc-note" class="neo-input" value="মাসিক মিটিং কিস্তি আদায়" />' +
'<button id="btn-bkc-save" class="btn btn-coral" style="width:100%;margin-top:12px;">নির্বাচিত কিস্তি একসাথে সেভ করুন</button>',
function() {
var currentRows = [];
function recalcSummary() {
var cnt = 0, sum = 0;
currentRows.forEach(function(item) {
var cb = document.getElementById('bkc-cb-' + item.mid);
var inp = document.getElementById('bkc-amt-' + item.mid);
if (cb && cb.checked && inp) {
var v = Math.max(0, Number(inp.value || 0));
if (v > 0) { cnt++; sum += v; }
}
});
document.getElementById('bkc-sum-badge').textContent = FS.toBn(cnt) + ' জন • ' + FS.taka(sum);
var btn = document.getElementById('btn-bkc-save');
if (btn) btn.textContent = cnt > 0 ? ('নির্বাচিত ' + FS.toBn(cnt) + ' জনের কিস্তি সেভ করুন (' + FS.taka(sum) + ')') : 'অন্তত ১ জন সদস্য নির্বাচন করুন';
}
function drawRows() {
var pVal = FS.normalizePeriod(document.getElementById('bkc-per').value || per);
var calc = FS.LedgerCalc.compute(state, pVal);
var box = document.getElementById('bkc-list');
currentRows = calc.defaulters.map(function(d) {
return { mid: d.member.member_id, name: d.member.name, no: FS.padMemberNo(d.member.member_no), due: d.due };
});
if (!currentRows.length) {
box.innerHTML = '<div class="neo-inset muted-center" style="color:var(--accent-green);font-weight:700;">' + FS.toBn(pVal) + ' মাসের সকল সদস্যের কিস্তি ইতিমধ্যেই পরিশোধ হয়েছে ✓</div>';
recalcSummary();
return;
}
box.innerHTML = currentRows.map(function(r) {
return '<div class="neo-inset row-between" style="margin-bottom:7px;padding:8px 10px;gap:8px;">' +
'<label class="row-gap" style="flex:1;cursor:pointer;min-width:0;">' +
'<input type="checkbox" id="bkc-cb-' + FS.esc(r.mid) + '" checked />' +
'<div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong>' + FS.esc(r.name) + '</strong> <span class="muted">#' + FS.esc(r.no) + '</span></div>' +
'</label>' +
'<input id="bkc-amt-' + FS.esc(r.mid) + '" type="number" class="neo-input" value="' + r.due + '" style="width:94px;padding:6px 8px;font-size:13px;" />' +
'</div>';
}).join('');
currentRows.forEach(function(r) {
document.getElementById('bkc-cb-' + r.mid).onchange = recalcSummary;
document.getElementById('bkc-amt-' + r.mid).oninput = recalcSummary;
});
recalcSummary();
}
document.getElementById('bkc-per').onchange = drawRows;
document.getElementById('bkc-all').onchange = function(e) {
var chk = !!e.target.checked;
currentRows.forEach(function(r) {
var cb = document.getElementById('bkc-cb-' + r.mid);
if (cb) cb.checked = chk;
});
recalcSummary();
};
drawRows();
document.getElementById('btn-bkc-save').onclick = async function() {
var pVal = FS.normalizePeriod(document.getElementById('bkc-per').value || per);
if (lockedYrs.indexOf(pVal.slice(0, 4)) !== -1) {
return FS.UI.toast('অর্থবছর ' + FS.toBn(pVal.slice(0, 4)) + ' লক করা আছে!');
}
var acc = document.getElementById('bkc-acc').value;
var note = document.getElementById('bkc-note').value.trim();
var session = FS.Auth.getSession();
var collector = (session && session.user) ? session.user.name : 'এডমিন';
var ops = [];
currentRows.forEach(function(r) {
var cb = document.getElementById('bkc-cb-' + r.mid);
var inp = document.getElementById('bkc-amt-' + r.mid);
if (cb && cb.checked && inp) {
var amt = Math.max(0, Number(inp.value || 0));
if (amt > 0) {
ops.push({
kind: 'ledger_add',
payload: { type: 'installment', member_id: r.mid, amount: amt, account_type: acc, period: pVal, is_advance: false, note: note, collected_by: collector }
});
}
}
});
if (!ops.length) return FS.UI.toast('কমপক্ষে ১ জন সদস্য নির্বাচন করুন');
var btn = document.getElementById('btn-bkc-save');
btn.disabled = true; btn.textContent = 'সেভ হচ্ছে...';
var res = await FS.Sync.enqueueBatch(FS.App.activeSomityId, ops);
FS.UI.closeModal();
FS.UI.toast(res.ok ? (FS.toBn(ops.length) + ' জনের কিস্তি একসাথে সেভ ও সিঙ্ক হয়েছে ✓') : (FS.toBn(ops.length) + 'টি কিস্তি অফলাইন কিউতে সংরক্ষিত হয়েছে'));
await FS.App.refreshActive(false);
};
}
);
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
'<select id="tx-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select></div>' +
'</div>' +
(function() {
var bks = (state.bank_accounts || []).filter(function(b) { return b.status !== 'closed'; });
if (!bks.length) return '';
return '<div id="tx-bank-wrap" class="hidden"><label class="field-lbl">নির্দিষ্ট ব্যাংক অ্যাকাউন্ট (অটো ব্যালেন্স আপডেট হবে)</label>' +
'<select id="tx-bank-id" class="neo-select"><option value="">-- সাধারণ ব্যাংক ওয়ালেট --</option>' +
bks.map(function(b) { return '<option value="' + FS.esc(b.bank_id) + '">' + FS.esc(b.bank_name) + (b.acct_last4 ? (' (..' + FS.esc(b.acct_last4) + ')') : '') + '</option>'; }).join('') +
'</select></div>';
})() +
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
var bkWrap = document.getElementById('tx-bank-wrap');
if (bkWrap) bkWrap.classList.toggle('hidden', document.getElementById('tx-acc').value !== 'bank');
var box = document.getElementById('tx-sim-preview');
if (!box) return;
var mid = document.getElementById('tx-mem').value;
var tp = document.getElementById('tx-type').value;
var amt = Number(document.getElementById('tx-amt').value || 0);
var mem = activeMems.find(function(x) { return x.member_id === mid; });
var mcLimTx = Math.max(0, Number((state.settings && state.settings.maker_checker_limit) || 0));
if (state.role !== 'owner' && mcLimTx > 0 && amt >= mcLimTx && ['office_expense', 'withdraw'].indexOf(tp) !== -1) {
box.textContent = '⚠️ ' + FS.taka(mcLimTx) + '+ হওয়ায় সেভ করলে Owner/অন্য অ্যাডমিনের ২য় অনুমোদনের জন্য যাবে।';
return;
}
if (!mem) { box.textContent = 'সমিতির অফিস খাতের এন্ট্রি।'; return; }
if (tp === 'onetime_capital') { box.textContent = 'এককালীন মূলধন ' + FS.taka(amt) + ' সরাসরি মূলধন ও শেয়ারে যুক্ত হবে।'; return; }
if (FS.SmartPay && (tp === 'installment' || tp === 'deposit')) {
box.textContent = FS.SmartPay.simulatePayment(state, mem, amt);
} else {
box.textContent = FS.esc(mem.name) + ' — ' + FS.taka(amt);
}
}
['tx-mem', 'tx-type', 'tx-amt', 'tx-acc'].forEach(function(id) {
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
bank_id: (document.getElementById('tx-acc').value === 'bank' && document.getElementById('tx-bank-id')) ? document.getElementById('tx-bank-id').value : '',
period: document.getElementById('tx-period').value.trim() || FS.curPeriod(),
is_advance: document.getElementById('tx-adv').checked,
note: rawNote,
collected_by: (session && session.user) ? session.user.name : 'এডমিন'
};
var res = await FS.Sync.enqueue(FS.App.activeSomityId, 'ledger_add', payload);
FS.UI.closeModal();
FS.UI.toast(res.ok ? 'লেনদেন সেভ ও ডাবল-এন্ট্রি আপডেট ✓' : 'অফলাইন কিউতে জমা হয়েছে (নেট এলে সিঙ্ক হবে)');
await FS.App.refreshActive(false);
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
(isStaff ? '<div class="row-gap" style="gap:6px;"><button id="btn-bulk-tx" class="btn btn-sm btn-green">বাল্ক</button><button id="btn-new-tx" class="btn btn-sm btn-coral">' + FSIcons.svg('plus', 15) + ' এন্ট্রি</button></div>' : '') +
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
var allSorted = (state.ledger || []).slice().sort(function(a, b) { return Number(b.created_at) - Number(a.created_at); });
var availYears = [];
allSorted.forEach(function(t) {
var y = FS.normalizePeriod(t.period || '').slice(0, 4);
if (y && y.length === 4 && availYears.indexOf(y) === -1) availYears.push(y);
});
availYears.sort().reverse();
if (txYearFilter !== 'all' && availYears.indexOf(txYearFilter) === -1) txYearFilter = 'all';
var qTx = txSearchQuery.trim().toLowerCase();
var list = allSorted.filter(function(t) {
if (walletFilter !== 'all' && t.account_type !== walletFilter) return false;
if (txYearFilter !== 'all' && FS.normalizePeriod(t.period || '').slice(0, 4) !== txYearFilter) return false;
if (!qTx) return true;
var tm = memMap[t.member_id];
var mName = tm ? String(tm.name || '').toLowerCase() : 'সমিতি অফিস';
var mNo = tm ? String(tm.member_no || '') : '';
var tLbl = String(FS.TX_TYPE_LABELS[t.type] || t.type || '').toLowerCase();
return mName.indexOf(qTx) !== -1 || mNo.indexOf(qTx) !== -1 || tLbl.indexOf(qTx) !== -1 ||
String(t.note || '').toLowerCase().indexOf(qTx) !== -1 || String(t.period || '').indexOf(qTx) !== -1;
});
var visibleTx = list.slice(0, txPageLimit);
html +=
'<div class="row-gap" style="margin-bottom:8px;flex-wrap:nowrap;">' +
'<input id="tx-search" class="neo-input" value="' + FS.esc(txSearchQuery) + '" placeholder="সদস্য, নোট, খাত বা মাস খুঁজুন..." style="flex:1;" />' +
(availYears.length > 0
? '<select id="tx-year-filter" class="neo-select" style="width:104px;padding:9px 8px;font-size:12px;">' +
'<option value="all">সব বছর</option>' +
availYears.map(function(y) { return '<option value="' + FS.esc(y) + '" ' + (txYearFilter === y ? 'selected' : '') + '>' + FS.toBn(y) + '</option>'; }).join('') +
'</select>'
: '') +
'</div>' +
'<div class="chip-bar">' +
[['all', 'সব মাধ্যম'], ['cash', 'নগদ'], ['bkash', 'বিকাশ'], ['nagad', 'নগদ অ্যাপ'], ['bank', 'ব্যাংক']].map(function(w) {
return '<button class="chip-btn ' + (walletFilter === w[0] ? 'active' : '') + '" data-wf="' + w[0] + '">' + w[1] + '</button>';
}).join('') +
'</div>' +
(list.length === 0
? '<div class="glass-card muted-center">এই ফিল্টারে কোনো লেনদেন পাওয়া যায়নি।</div>'
: visibleTx.map(function(tx) {
var m = memMap[tx.member_id];
var isVoid = String(tx.is_voided) === 'yes';
var isOut = ['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'transfer_out', 'asset_invest', 'invest_loss', 'welfare_out', 'dividend_cash'].indexOf(tx.type) !== -1;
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
}).join('') + (list.length > visibleTx.length
? '<button id="btn-tx-more" class="btn btn-sm btn-blue" style="width:100%;margin-top:6px;">আরও লেনদেন দেখুন (বাকি ' + FS.toBn(list.length - visibleTx.length) + 'টি)</button>'
: '')
);
}
slot.innerHTML = html;
slot.querySelectorAll('[data-txm]').forEach(function(b) {
b.onclick = function() { txViewMode = b.getAttribute('data-txm'); renderTransactionsAndMatrix(slot, state, isStaff, isAdmin); };
});
slot.querySelectorAll('[data-wf]').forEach(function(b) {
b.onclick = function() { walletFilter = b.getAttribute('data-wf'); txPageLimit = 80; renderTransactionsAndMatrix(slot, state, isStaff, isAdmin); };
});
if (document.getElementById('tx-search')) {
var txS = document.getElementById('tx-search');
txS.oninput = function(e) {
txSearchQuery = e.target.value;
txPageLimit = 80;
var pos = txS.selectionStart || txSearchQuery.length;
renderTransactionsAndMatrix(slot, state, isStaff, isAdmin);
var nextS = document.getElementById('tx-search');
if (nextS) { nextS.focus(); try { nextS.setSelectionRange(pos, pos); } catch (er) {} }
};
}
if (document.getElementById('tx-year-filter')) {
document.getElementById('tx-year-filter').onchange = function(e) {
txYearFilter = e.target.value || 'all';
txPageLimit = 80;
renderTransactionsAndMatrix(slot, state, isStaff, isAdmin);
};
}
if (document.getElementById('btn-tx-more')) {
document.getElementById('btn-tx-more').onclick = function() {
txPageLimit += 80;
renderTransactionsAndMatrix(slot, state, isStaff, isAdmin);
};
}
if (document.getElementById('mat-period')) {
document.getElementById('mat-period').onchange = function(e) {
selectedPeriod = e.target.value || FS.curPeriod();
renderTransactionsAndMatrix(slot, state, isStaff, isAdmin);
};
}
if (document.getElementById('btn-bulk-tx')) {
document.getElementById('btn-bulk-tx').onclick = function() { FS.Ledger.openBulkCollectModal(state, selectedPeriod); };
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
b.onclick = function() {
var txId = b.getAttribute('data-void');
FS.UI.confirmModal('লেনদেন বাতিল (Undo) নিশ্চিত করুন',
'আপনি কি নিশ্চিতভাবে রসিদ নং ' + txId + ' বাতিল (Void) করতে চান? এটি অডিট লগে স্থায়ীভাবে রেকর্ড থাকবে।',
'হ্যাঁ, বাতিল করুন',
async function() {
await FS.Sync.enqueue(FS.App.activeSomityId, 'ledger_void', { tx_id: txId, reason: 'এডমিন কর্তৃক বাতিল (Audit Undo)' });
FS.UI.toast('লেনদেন বাতিল (Void) ও অডিট লগে সংরক্ষিত হয়েছে');
FS.App.refreshActive(false);
}, true
);
};
});
}
})(window);
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
var selectedMap = {}; // msg_id -> true
var EDIT_WINDOW_MS = 15 * 60 * 1000;
function clearKey(sid, ch) {
return String(sid || '') + '::' + String(ch || 'general');
}
function getHiddenList() {
var arr = FS.Store ? FS.Store.getGlobal('chat_hidden_ids', []) : [];
return Array.isArray(arr) ? arr : [];
}
function getHiddenSet() {
var set = {};
getHiddenList().forEach(function(id) { if (id) set[String(id)] = true; });
return set;
}
function hideMessagesForMe(msgIds) {
var cur = getHiddenList();
var seen = getHiddenSet();
(msgIds || []).forEach(function(id) {
var s = String(id || '');
if (s && !seen[s]) { seen[s] = true; cur.push(s); }
});
var trimmed = cur.slice(-200);
if (FS.Store) FS.Store.setGlobal('chat_hidden_ids', trimmed);
if (FS.Auth && typeof FS.Auth.syncCloudPrefs === 'function') {
FS.Auth.syncCloudPrefs({ chat_hidden_ids: trimmed });
}
return trimmed;
}
function getClearedTs(uid, sid, ch) {
var gMap = FS.Store ? FS.Store.getGlobal('chat_cleared_map', {}) : {};
var cloudTs = Number((gMap && gMap[clearKey(sid, ch)]) || 0);
var localMap = (FS.Store && uid && sid) ? FS.Store.getTenant(uid, sid, 'chat_cleared_ts', {}) : {};
var localTs = Number((localMap && localMap[ch]) || 0);
return Math.max(cloudTs, localTs);
}
function setClearedTs(uid, sid, ch, ts) {
var val = Math.max(0, Number(ts || 0));
if (FS.Store && uid && sid) {
var lMap = FS.Store.getTenant(uid, sid, 'chat_cleared_ts', {});
lMap[ch] = val;
FS.Store.setTenant(uid, sid, 'chat_cleared_ts', lMap);
}
if (FS.Store) {
var gMap = FS.Store.getGlobal('chat_cleared_map', {});
if (!gMap || typeof gMap !== 'object' || Array.isArray(gMap)) gMap = {};
if (val > 0) gMap[clearKey(sid, ch)] = val;
else delete gMap[clearKey(sid, ch)];
FS.Store.setGlobal('chat_cleared_map', gMap);
if (FS.Auth && typeof FS.Auth.syncCloudPrefs === 'function') {
FS.Auth.syncCloudPrefs({ chat_cleared_map: gMap });
}
}
}
function isMsgDeleted(m) {
if (!m) return false;
var meta = FS.safeJson ? FS.safeJson(m.meta_json, {}) : {};
return !!(meta && meta.deleted_for_all);
}
function canEditMsg(m, rm) {
if (!m || !rm || m._pending || m.poll_json) return false;
if (m.sender_id !== rm.uid) return false;
var meta = FS.safeJson ? FS.safeJson(m.meta_json, {}) : {};
if (meta.deleted_for_all || meta.media_type) return false;
return (Date.now() - Number(m.created_at || 0)) <= EDIT_WINDOW_MS;
}
function canUnsendMsg(m, rm) {
if (!m || !rm || m._pending || isMsgDeleted(m)) return false;
if (m.sender_id === rm.uid) return true;
return !rm.isDm && !!rm.isAdmin;
}
function openEditModal(state, rm, m, displayFn) {
var plain = displayFn(rm.sid, m);
FS.UI.openModal('বার্তা এডিট করুন (১৫ মিনিটের মধ্যে)',
'<textarea id="ce-txt" class="neo-textarea" rows="3">' + FS.esc(plain) + '</textarea>' +
'<div class="muted" style="margin-top:6px;font-size:11.5px;">এডিট করলে বার্তার পাশে (এডিটেড) চিহ্ন দেখাবে।</div>' +
'<button id="btn-ce-save" class="btn btn-coral" style="width:100%;margin-top:12px;">আপডেট করুন ✓</button>',
function() {
document.getElementById('btn-ce-save').onclick = async function() {
var nextPlain = document.getElementById('ce-txt').value.trim();
if (!nextPlain) return FS.UI.toast('খালি বার্তা সেভ করা যাবে না');
var wireText = nextPlain;
var isEnc = false;
if (rm.isDm && FS.DmCrypto) {
wireText = FS.DmCrypto.encrypt(rm.sid, rm.curChan, nextPlain);
isEnc = true;
}
FS.UI.closeModal();
FS._ChatActions.clearSelection();
await FS.Sync.enqueueChatFast(rm.sid, 'chat_edit', {
msg_id: m.msg_id,
text: wireText,
encrypted: isEnc
}, null);
FS.UI.toast('বার্তা এডিট হয়েছে ✓');
};
}
);
}
function openImageLightbox(imgSrc, senderName, timeStr) {
if (!imgSrc) return;
FS.UI.openModal((senderName || 'ছবি') + (timeStr ? (' • ' + timeStr) : ''),
'<div style="text-align:center;">' +
'<img src="' + FS.esc(imgSrc) + '" class="chat-lightbox-img" alt="ছবি" />' +
'<div style="margin-top:10px;">' +
'<a href="' + FS.esc(imgSrc) + '" download="somity_chat_photo.jpg" class="btn btn-sm btn-blue" style="text-decoration:none;">ছবি সেভ করুন</a>' +
'</div>' +
'</div>'
);
}
function confirmClearChat(rm, hasCleared, onDone) {
if (hasCleared) {
setClearedTs(rm.uid, rm.sid, rm.curChan, 0);
FS.UI.toast('ক্লিয়ার করা চ্যাট ফিরিয়ে আনা হয়েছে ✓');
if (typeof onDone === 'function') onDone();
return;
}
FS.UI.confirmModal('পুরো চ্যাট ক্লিয়ার করুন',
'শুধু আপনার অ্যাকাউন্ট থেকে এই চ্যাটের সব পুরোনো বার্তা ক্লিয়ার করতে চান? (নতুন ফোনে লগইন করলেও এটি ক্লিয়ার থাকবে, অন্যদের চ্যাট অক্ষত থাকবে।)',
'হ্যাঁ, ক্লিয়ার করুন',
function() {
setClearedTs(rm.uid, rm.sid, rm.curChan, Date.now());
FS._ChatActions.clearSelection();
FS.UI.toast('আপনার অ্যাকাউন্ট থেকে চ্যাট ক্লিয়ার হয়েছে ✓');
if (typeof onDone === 'function') onDone();
}, true
);
}
function renderSelectBarHtml(rm, msgMap) {
var ids = Object.keys(selectedMap).filter(function(k) { return selectedMap[k] && msgMap[k]; });
if (!ids.length) return '';
var msgs = ids.map(function(id) { return msgMap[id]; });
var one = msgs.length === 1 ? msgs[0] : null;
var allCanUnsend = msgs.every(function(m) { return canUnsendMsg(m, rm); });
var canEditOne = one && canEditMsg(one, rm);
return '<div class="chat-select-bar" id="chat-sel-bar">' +
'<div class="row-gap" style="gap:6px;">' +
'<button type="button" id="btn-cs-close" class="btn btn-sm" style="padding:4px 9px;">✕</button>' +
'<strong>' + FS.toBn(ids.length) + 'টি সিলেক্ট</strong>' +
'</div>' +
'<div class="row-gap" style="gap:5px;">' +
'<button type="button" id="btn-cs-copy" class="btn btn-sm">কপি</button>' +
(one && rm.canWrite && !isMsgDeleted(one) ? '<button type="button" id="btn-cs-reply" class="btn btn-sm btn-blue">রিপ্লাই</button>' : '') +
(canEditOne ? '<button type="button" id="btn-cs-edit" class="btn btn-sm btn-gold">এডিট</button>' : '') +
'<button type="button" id="btn-cs-del-me" class="btn btn-sm">আমার থেকে মুছুন</button>' +
(allCanUnsend ? '<button type="button" id="btn-cs-unsend" class="btn btn-sm btn-danger">সবার থেকে মুছুন</button>' : '') +
'</div>' +
'</div>';
}
function bindSelectBar(container, state, rm, msgMap, displayFn, onReply, onRerender) {
var ids = Object.keys(selectedMap).filter(function(k) { return selectedMap[k] && msgMap[k]; });
if (!ids.length) return;
var msgs = ids.map(function(id) { return msgMap[id]; });
var closeBtn = document.getElementById('btn-cs-close');
if (closeBtn) closeBtn.onclick = function() { FS._ChatActions.clearSelection(); onRerender(); };
var copyBtn = document.getElementById('btn-cs-copy');
if (copyBtn) {
copyBtn.onclick = function() {
var joined = msgs.map(function(m) { return displayFn(rm.sid, m); }).filter(Boolean).join('\n');
if (navigator.clipboard && joined) {
navigator.clipboard.writeText(joined).then(function() { FS.UI.toast('কপি হয়েছে ✓'); }).catch(function() {});
} else {
FS.UI.toast(joined ? 'টেক্সট কপি প্রস্তুত' : 'কপি করার মতো টেক্সট নেই');
}
FS._ChatActions.clearSelection();
onRerender();
};
}
var repBtn = document.getElementById('btn-cs-reply');
if (repBtn && msgs.length === 1) {
repBtn.onclick = function() {
var m = msgs[0];
FS._ChatActions.clearSelection();
if (typeof onReply === 'function') onReply(m);
};
}
var editBtn = document.getElementById('btn-cs-edit');
if (editBtn && msgs.length === 1) {
editBtn.onclick = function() { openEditModal(state, rm, msgs[0], displayFn); };
}
var delMeBtn = document.getElementById('btn-cs-del-me');
if (delMeBtn) {
delMeBtn.onclick = function() {
hideMessagesForMe(ids);
FS._ChatActions.clearSelection();
FS.UI.toast(FS.toBn(ids.length) + 'টি বার্তা শুধু আপনার থেকে মুছে ফেলা হয়েছে ✓');
onRerender();
};
}
var unsendBtn = document.getElementById('btn-cs-unsend');
if (unsendBtn) {
unsendBtn.onclick = function() {
FS.UI.confirmModal('সবার থেকে মুছুন (Unsend)',
'নির্বাচিত ' + FS.toBn(ids.length) + 'টি বার্তা সবার চ্যাট থেকে স্থায়ীভাবে মুছে ফেলতে চান?',
'হ্যাঁ, সবার থেকে মুছুন',
async function() {
var ops = ids.map(function(id) { return { kind: 'chat_unsend', payload: { msg_id: id } }; });
FS._ChatActions.clearSelection();
if (ops.length === 1) {
await FS.Sync.enqueueChatFast(rm.sid, 'chat_unsend', ops[0].payload, null);
} else {
await FS.Sync.enqueueBatch(rm.sid, ops);
}
FS.UI.toast('সবার থেকে মুছে ফেলা হয়েছে ✓');
onRerender();
}, true
);
};
}
}
FS._ChatActions = {
getHiddenSet: getHiddenSet,
hideMessagesForMe: hideMessagesForMe,
getClearedTs: getClearedTs,
setClearedTs: setClearedTs,
isMsgDeleted: isMsgDeleted,
canEditMsg: canEditMsg,
canUnsendMsg: canUnsendMsg,
hasSelection: function() { return Object.keys(selectedMap).some(function(k) { return !!selectedMap[k]; }); },
isSelected: function(id) { return !!selectedMap[id]; },
toggleSelect: function(id) {
if (!id) return;
if (selectedMap[id]) delete selectedMap[id];
else selectedMap[id] = true;
},
clearSelection: function() { selectedMap = {}; },
renderSelectBarHtml: renderSelectBarHtml,
bindSelectBar: bindSelectBar,
openEditModal: openEditModal,
openImageLightbox: openImageLightbox,
confirmClearChat: confirmClearChat
};
})(window);
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
function formatShortTimeBn(ts) {
if (!ts) return '';
var d = new Date(Number(ts));
if (isNaN(d.getTime())) return '';
var now = new Date();
var sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
if (sameDay) {
var h = d.getHours();
var m = String(d.getMinutes()).padStart(2, '0');
return FS.toBn((h % 12 || 12) + ':' + m) + (h >= 12 ? ' PM' : ' AM');
}
return FS.formatDateBn(ts);
}
function msgPreview(sid, m, displayFn) {
if (!m) return '';
var meta = FS.safeJson ? FS.safeJson(m.meta_json, {}) : {};
if (meta.deleted_for_all) return '🚫 এই বার্তাটি মুছে ফেলা হয়েছে';
var txt = displayFn(sid, m);
if (txt) return txt;
if (meta.media_type === 'image') return '📷 ছবি';
if (meta.media_type === 'audio') return '🎤 ভয়েস মেসেজ';
return 'মিডিয়া বার্তা';
}
function avatarCircleHtml(m, fallbackTitle) {
if (m && m.photo_url) {
return '<img class="chat-inbox-avatar" src="' + FS.esc(m.photo_url) + '" alt="" />';
}
var ch = String((m && m.name) || fallbackTitle || '?').trim().slice(0, 1);
return '<div class="chat-inbox-avatar">' + FS.esc(ch) + '</div>';
}
function renderRecentThreads(container, state, headerHtml, allMsgs, rm, ctx) {
var hiddenSet = FS._ChatActions ? FS._ChatActions.getHiddenSet() : {};
var lastSeenAll = Number(FS.Store.getTenant(rm.uid, rm.sid, 'last_chat_seen_ts', 0));
var memByUid = {};
(state.members || []).forEach(function(m) { if (m.user_id) memByUid[m.user_id] = m; });
var threadMap = {};
var unreadMap = {};
allMsgs.forEach(function(m) {
if (!m || hiddenSet[m.msg_id]) return;
var ch = String(m.channel || 'general');
if (ch === 'admin_room' && !rm.isCommittee) return;
var clearedTs = FS._ChatActions ? FS._ChatActions.getClearedTs(rm.uid, rm.sid, ch) : 0;
if (clearedTs > 0 && Number(m.created_at || 0) <= clearedTs) return;
threadMap[ch] = m;
if (lastSeenAll > 0 && Number(m.created_at || 0) > lastSeenAll && m.sender_id !== rm.uid) {
unreadMap[ch] = (unreadMap[ch] || 0) + 1;
}
});
var threads = Object.keys(threadMap).map(function(ch) {
var last = threadMap[ch];
var title = ch === 'general' ? 'সমিতি গ্রুপ চ্যাট'
: (ch === 'announcements' ? 'অফিশিয়াল নোটিশ বোর্ড'
: (ch === 'admin_room' ? 'কমিটি রুম' : 'ব্যক্তিগত চ্যাট'));
var dmPeer = null;
var peerMem = null;
if (ch.indexOf('dm::') === 0 || ch.indexOf('dm_') === 0) {
var parts = ch.indexOf('dm::') === 0 ? ch.split('::') : [];
var meta0 = FS.safeJson ? FS.safeJson(last.meta_json, {}) : {};
var otherUid = parts.length === 3 ? (parts[1] === rm.uid ? parts[2] : parts[1]) : (last.sender_id === rm.uid ? (meta0.dm_to_id || '') : last.sender_id);
if (!otherUid || otherUid === rm.uid) return null;
peerMem = memByUid[otherUid];
title = peerMem ? peerMem.name : (last.sender_id === rm.uid ? (meta0.dm_to_name || 'সদস্য') : last.sender_name);
dmPeer = { user_id: otherUid, name: title, member_no: peerMem ? peerMem.member_no : '-' };
}
return { ch: ch, title: title, last: last, dmPeer: dmPeer, peerMem: peerMem, unread: unreadMap[ch] || 0 };
}).filter(Boolean).sort(function(a, b) { return Number(b.last.created_at || 0) - Number(a.last.created_at || 0); });
if (ctx.searchText) {
var q = ctx.searchText.toLowerCase();
threads = threads.filter(function(t) {
return t.title.toLowerCase().indexOf(q) !== -1 || msgPreview(rm.sid, t.last, ctx.displayFn).toLowerCase().indexOf(q) !== -1;
});
}
container.innerHTML = headerHtml +
(threads.length === 0
? '<div class="neo-card muted-center">এখনো কোনো সাম্প্রতিক চ্যাট থ্রেড নেই।</div>'
: threads.map(function(t) {
var isDm = !!t.dmPeer;
var prevTxt = msgPreview(rm.sid, t.last, ctx.displayFn);
var prefix = t.last.sender_id === rm.uid ? 'আপনি: ' : (FS.esc(t.last.sender_name) + ': ');
return '<div class="chat-inbox-item" data-open-thr="' + FS.esc(t.ch) + '">' +
'<div class="row-gap" style="flex:1;min-width:0;">' +
avatarCircleHtml(t.peerMem, t.title) +
'<div style="flex:1;min-width:0;">' +
'<div class="row-gap" style="gap:5px;"><strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + FS.esc(t.title) + '</strong>' +
(isDm ? '<span class="badge badge-blue" style="font-size:10px;">🔒</span>' : '<span class="badge" style="font-size:10px;">রুম</span>') + '</div>' +
'<div class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;font-size:12px;">' +
prefix + FS.esc(prevTxt.slice(0, 58)) +
'</div>' +
'</div>' +
'</div>' +
'<div style="text-align:right;flex-shrink:0;">' +
'<div class="muted" style="font-size:11px;">' + formatShortTimeBn(t.last.created_at) + '</div>' +
(t.unread > 0 ? '<div style="margin-top:4px;"><span class="chat-unread-dot">' + FS.toBn(t.unread > 99 ? '99+' : t.unread) + '</span></div>' : '') +
'</div>' +
'</div>';
}).join('')
);
ctx.bindCommonHeader(container, state, false);
container.querySelectorAll('[data-open-thr]').forEach(function(el) {
el.onclick = function() {
var ch = el.getAttribute('data-open-thr');
var found = threads.find(function(x) { return x.ch === ch; });
if (found && found.dmPeer) {
ctx.openDmPeer(found.dmPeer);
} else {
ctx.openRoomChannel(ch);
}
};
});
}
function renderDmDirectory(container, state, headerHtml, allMsgs, rm, ctx) {
var hiddenSet = FS._ChatActions ? FS._ChatActions.getHiddenSet() : {};
var lastSeenAll = Number(FS.Store.getTenant(rm.uid, rm.sid, 'last_chat_seen_ts', 0));
var peers = (state.members || []).filter(function(m) {
return m.status === 'active' && m.user_id && m.user_id !== rm.uid;
});
if (ctx.searchText) {
var q = ctx.searchText.toLowerCase();
peers = peers.filter(function(m) {
return String(m.name || '').toLowerCase().indexOf(q) !== -1 || String(m.phone || '').indexOf(q) !== -1;
});
}
var enriched = peers.map(function(m) {
var dmCh = ctx.makeDmChannel(rm.uid, m.user_id);
var clearedTs = FS._ChatActions ? FS._ChatActions.getClearedTs(rm.uid, rm.sid, dmCh) : 0;
var convMsgs = allMsgs.filter(function(x) {
if (!x || x.channel !== dmCh || hiddenSet[x.msg_id]) return false;
if (clearedTs > 0 && Number(x.created_at || 0) <= clearedTs) return false;
return true;
});
var last = convMsgs.length ? convMsgs[convMsgs.length - 1] : null;
var unread = lastSeenAll > 0
? convMsgs.filter(function(x) { return Number(x.created_at || 0) > lastSeenAll && x.sender_id !== rm.uid; }).length
: 0;
return {
member: m,
last: last,
lastTs: last ? Number(last.created_at || 0) : 0,
count: convMsgs.length,
unread: unread
};
}).sort(function(a, b) {
if (b.lastTs !== a.lastTs) return b.lastTs - a.lastTs;
return String(a.member.name || '').localeCompare(String(b.member.name || ''));
});
container.innerHTML = headerHtml +
'<div class="neo-card" style="padding:13px;">' +
'<strong>ব্যক্তিগত ইনবক্স (১-টু-১) • ' + FS.toBn(enriched.length) + ' জন</strong>' +
'<div class="muted" style="margin-bottom:10px;font-size:12px;">🔒 ১-টু-১ মেসেজ এনক্রিপ্টেড থাকে — শুধু দুজনই পড়তে পারবেন। নিজেকে নিজে মেসেজ দেওয়া যাবে না।</div>' +
(enriched.length === 0
? '<div class="muted-center">অ্যাপে যুক্ত অন্য কোনো সক্রিয় সদস্য এখনো নেই।</div>'
: enriched.map(function(item) {
var m = item.member;
var prev = item.last
? ((item.last.sender_id === rm.uid ? 'আপনি: ' : '') + msgPreview(rm.sid, item.last, ctx.displayFn))
: (FS.ROLE_LABELS[m.role] || m.role) + ' • #' + FS.padMemberNo(m.member_no);
return '<div class="chat-inbox-item" data-dm-uid="' + FS.esc(m.user_id) + '">' +
'<div class="row-gap" style="flex:1;min-width:0;">' +
avatarCircleHtml(m, m.name) +
'<div style="flex:1;min-width:0;">' +
'<div style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + FS.esc(m.name) + '</div>' +
'<div class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;margin-top:2px;">' + FS.esc(prev.slice(0, 56)) + '</div>' +
'</div>' +
'</div>' +
'<div style="text-align:right;flex-shrink:0;">' +
'<div class="muted" style="font-size:11px;">' + (item.lastTs ? formatShortTimeBn(item.lastTs) : 'নতুন') + '</div>' +
(item.unread > 0
? '<div style="margin-top:4px;"><span class="chat-unread-dot">' + FS.toBn(item.unread > 99 ? '99+' : item.unread) + '</span></div>'
: '<div style="margin-top:3px;"><span class="badge badge-blue" style="font-size:10px;">' + (item.count > 0 ? FS.toBn(item.count) : 'মেসেজ') + '</span></div>') +
'</div>' +
'</div>';
}).join('')
) +
'</div>';
ctx.bindCommonHeader(container, state, false);
container.querySelectorAll('[data-dm-uid]').forEach(function(el) {
el.onclick = function() {
var peer = peers.find(function(x) { return x.user_id === el.getAttribute('data-dm-uid'); });
if (!peer || peer.user_id === rm.uid) return;
ctx.openDmPeer({ user_id: peer.user_id, name: peer.name, member_no: peer.member_no });
};
});
}
FS._ChatInbox = {
renderRecentThreads: renderRecentThreads,
renderDmDirectory: renderDmDirectory,
formatShortTimeBn: formatShortTimeBn
};
})(window);
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
var topMode = 'rooms'; // 'recent' | 'rooms' | 'dm'
var activeChannel = 'general';
var activeDmPeer = null; // { user_id, name, member_no }
var pendingDeepLink = null; // { somity_id, channel, peer_uid }
var replyTarget = null;
var searchText = '';
var chatPageLimit = 100;
var mediaRecorder = null;
var recChunks = [];
var isRecording = false;
var lastContainer = null;
var QUICK_EMOJIS = ['👍', '❤️', '😂', '🔥', '👏'];
var QUICK_CHIPS = ['আসসালামু আলাইকুম', 'কিস্তি পাঠিয়ে দিয়েছি ✓', 'ধন্যবাদ', 'মিটিং কবে?', 'আমি একমত 👍'];
function formatTimeOnlyBn(ts) {
if (!ts) return '';
var d = new Date(Number(ts));
if (isNaN(d.getTime())) return '';
var h = d.getHours();
var m = String(d.getMinutes()).padStart(2, '0');
return FS.toBn((h % 12 || 12) + ':' + m) + (h >= 12 ? ' PM' : ' AM');
}
function dateDayKey(ts) {
var d = new Date(Number(ts || 0));
if (isNaN(d.getTime())) return '';
return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}
function formatDateSeparatorBn(ts) {
var d = new Date(Number(ts || 0));
if (isNaN(d.getTime())) return '';
var now = new Date();
var todayKey = dateDayKey(now.getTime());
var yestKey = dateDayKey(now.getTime() - 86400000);
var k = dateDayKey(ts);
if (k === todayKey) return 'আজ';
if (k === yestKey) return 'গতকাল';
return FS.formatDateBn(ts);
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
function applyPendingDeepLink(state, uid) {
if (!pendingDeepLink || pendingDeepLink.somity_id !== FS.App.activeSomityId) return;
var dl = pendingDeepLink;
pendingDeepLink = null;
if (dl.channel === 'dm' && dl.peer_uid && dl.peer_uid !== uid) {
var peerM = (state.members || []).find(function(m) { return m.user_id === dl.peer_uid && m.status === 'active'; });
topMode = 'dm';
activeDmPeer = peerM
? { user_id: peerM.user_id, name: peerM.name, member_no: peerM.member_no }
: { user_id: dl.peer_uid, name: 'ব্যক্তিগত চ্যাট', member_no: '-' };
replyTarget = null;
return;
}
if (dl.channel === 'admin_room' || dl.channel === 'announcements' || dl.channel === 'notice') {
topMode = 'rooms';
activeChannel = dl.channel === 'notice' ? 'announcements' : dl.channel;
activeDmPeer = null;
replyTarget = null;
return;
}
topMode = 'rooms';
activeChannel = 'general';
activeDmPeer = null;
}
function getRoomMeta(state) {
var session = FS.Auth.getSession();
var uid = session && session.user ? session.user.user_id : '';
var sid = FS.App.activeSomityId;
var isMemView = FS.isMemberViewActive ? FS.isMemberViewActive(state) : (state.role === 'member');
var isAdmin = !isMemView && FS.hasPerm(state, 'can_post_notice');
var isCommittee = !isMemView && (['owner', 'admin', 'cashier', 'auditor'].indexOf(state.role) !== -1 || FS.hasPerm(state, 'can_view_audit'));
if (activeDmPeer && activeDmPeer.user_id === uid) activeDmPeer = null; // Hard Self-DM guard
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
var clearedBefore = FS._ChatActions ? FS._ChatActions.getClearedTs(rm.uid, rm.sid, rm.curChan) : 0;
var hiddenSet = FS._ChatActions ? FS._ChatActions.getHiddenSet() : {};
var msgMap = {};
allMsgs.forEach(function(m) { msgMap[m.msg_id] = m; });
var filtered = allMsgs.filter(function(m) {
if (!m || hiddenSet[m.msg_id]) return false;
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
var pinnedInChannel = filtered.filter(function(m) {
return m.is_pinned === 'yes' && !(FS._ChatActions && FS._ChatActions.isMsgDeleted(m));
}).slice(-1)[0];
var olderCount = Math.max(0, filtered.length - chatPageLimit);
var visibleMsgs = olderCount > 0 ? filtered.slice(filtered.length - chatPageLimit) : filtered;
var loadMoreHtml = olderCount > 0
? '<div style="text-align:center;margin-bottom:10px;"><button type="button" id="btn-chat-load-more" class="btn btn-sm btn-blue">আরও পুরোনো বার্তা দেখুন (বাকি ' + FS.toBn(olderCount) + 'টি)</button></div>'
: '';
var prevDayKey = '';
var listHtml = visibleMsgs.length ? loadMoreHtml + visibleMsgs.map(function(m) {
var dayK = dateDayKey(m.created_at);
var sepHtml = (dayK && dayK !== prevDayKey)
? '<div class="chat-date-sep"><span class="chat-date-pill">' + FS.esc(formatDateSeparatorBn(m.created_at)) + '</span></div>'
: '';
prevDayKey = dayK;
var mine = m.sender_id === rm.uid;
var isNotice = m.channel === 'announcements';
var meta = FS.safeJson ? FS.safeJson(m.meta_json, {}) : {};
var isDeleted = !!(meta && meta.deleted_for_all);
var isSel = FS._ChatActions && FS._ChatActions.isSelected(m.msg_id);
var plainText = isDeleted ? '' : displayMsgText(rm.sid, m);
var isReceiptCard = !isDeleted && plainText.indexOf('[রসিদ]') === 0;
var poll = !isDeleted && FS.safeJson ? FS.safeJson(m.poll_json, null) : null;
var replyHtml = '';
if (!isDeleted && m.reply_to && msgMap[m.reply_to]) {
var orig = msgMap[m.reply_to];
var origDel = FS._ChatActions && FS._ChatActions.isMsgDeleted(orig);
var origPlain = origDel ? '🚫 মুছে ফেলা বার্তা' : displayMsgText(rm.sid, orig);
replyHtml = '<div class="chat-reply-quote"><strong>' + FS.esc(orig.sender_name) + '</strong>: ' + FS.esc(origPlain.slice(0, 90)) + '</div>';
}
var mediaHtml = '';
if (!isDeleted && meta.media_type === 'image' && meta.media_url) {
mediaHtml = '<img src="' + FS.esc(meta.media_url) + '" class="chat-media-img" style="cursor:pointer;" data-lb-msg="' + FS.esc(m.msg_id) + '" alt="ছবি" />';
} else if (!isDeleted && meta.media_type === 'audio' && meta.media_url) {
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
var reacts = !isDeleted ? (meta.reactions || {}) : {};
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
var bodyHtml = isDeleted
? '<div class="chat-deleted-msg">🚫 এই বার্তাটি মুছে ফেলা হয়েছে</div>'
: (isReceiptCard
? '<div class="chat-receipt-card"><div style="font-weight:700;color:#059669;margin-bottom:3px;">' + FSIcons.svg('receipt', 14) + ' শেয়ারকৃত ডিজিটাল রসিদ</div><div>' + FS.esc(plainText.replace('[রসিদ]', '').trim()) + '</div></div>'
: (plainText ? '<div style="white-space:pre-wrap;word-break:break-word;">' + FS.esc(plainText) + (meta.edited_at ? '<span class="chat-edited-tag">(এডিটেড)</span>' : '') + '</div>' : ''));
var statusTick = mine ? (m._pending ? ' 🕒' : ' ✓') : '';
var encLock = (!isDeleted && rm.isDm && FS.DmCrypto && FS.DmCrypto.isEncrypted(m.text)) ? ' 🔒' : '';
return sepHtml +
'<div class="chat-bubble ' + (mine ? 'mine' : '') + (isNotice ? ' notice' : '') + (isSel ? ' selected' : '') + '" data-msg-card="' + FS.esc(m.msg_id) + '" style="' + (m._pending ? 'opacity:0.78;' : '') + '">' +
'<div class="chat-meta row-between">' +
'<span>' + (isSel ? '☑️ ' : '') + FS.esc(m.sender_name) + (m.is_pinned === 'yes' && !isDeleted ? ' • পিন্ড' : '') + encLock + '</span>' +
'<span>' + formatTimeOnlyBn(m.created_at) + statusTick + '</span>' +
'</div>' +
replyHtml + bodyHtml + mediaHtml + pollHtml + reactBarHtml +
(!m._pending ?
'<div class="chat-bubble-actions">' +
'<button type="button" class="chat-act-link" data-sel-msg="' + FS.esc(m.msg_id) + '">' + (isSel ? 'আনমার্ক' : 'মার্ক') + '</button>' +
(!isDeleted ? '<button type="button" class="chat-act-link" data-react-pick="' + FS.esc(m.msg_id) + '">😊+</button>' : '') +
(!isDeleted && rm.canWrite ? '<button type="button" class="chat-act-link" data-reply-id="' + FS.esc(m.msg_id) + '">রিপ্লাই</button>' : '') +
(!isDeleted && rm.isAdmin && !rm.isDm ? '<button type="button" class="chat-act-link" data-pin-id="' + FS.esc(m.msg_id) + '" data-pin-next="' + (m.is_pinned === 'yes' ? '0' : '1') + '">' + (m.is_pinned === 'yes' ? 'আনপিন' : 'পিন') + '</button>' : '') +
'</div>' : '') +
'</div>';
}).join('') : '<div class="muted-center">এই চ্যানেলে এখনো কোনো বার্তা নেই।</div>';
return { listHtml: listHtml, msgMap: msgMap, pinnedInChannel: pinnedInChannel, clearedBefore: clearedBefore };
}
function bindMessageActions(scrollEl, state, rm, msgMap) {
if (!scrollEl) return;
function rerenderRoom() {
if (lastContainer) FS.Chat.render(lastContainer, state);
}
scrollEl.querySelectorAll('[data-sel-msg]').forEach(function(btn) {
btn.onclick = function(e) {
if (e && e.stopPropagation) e.stopPropagation();
if (FS._ChatActions) FS._ChatActions.toggleSelect(btn.getAttribute('data-sel-msg'));
rerenderRoom();
};
});
scrollEl.querySelectorAll('[data-msg-card]').forEach(function(card) {
var mid = card.getAttribute('data-msg-card');
card.oncontextmenu = function(e) {
if (e && e.preventDefault) e.preventDefault();
if (FS._ChatActions) { FS._ChatActions.toggleSelect(mid); rerenderRoom(); }
};
card.onclick = function(e) {
if (!FS._ChatActions || !FS._ChatActions.hasSelection()) return;
if (e && e.target && e.target.closest && e.target.closest('button,a,audio,img')) return;
FS._ChatActions.toggleSelect(mid);
rerenderRoom();
};
});
scrollEl.querySelectorAll('[data-lb-msg]').forEach(function(img) {
img.onclick = function() {
var m = msgMap[img.getAttribute('data-lb-msg')];
if (!m || !FS._ChatActions) return;
var meta = FS.safeJson ? FS.safeJson(m.meta_json, {}) : {};
FS._ChatActions.openImageLightbox(meta.media_url, m.sender_name, formatTimeOnlyBn(m.created_at));
};
});
scrollEl.querySelectorAll('[data-reply-id]').forEach(function(btn) {
btn.onclick = function() {
var m = msgMap[btn.getAttribute('data-reply-id')];
if (!m) return;
replyTarget = { msg_id: m.msg_id, sender_name: m.sender_name, text: displayMsgText(rm.sid, m) };
rerenderRoom();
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
var moreBtn = document.getElementById('btn-chat-load-more');
if (moreBtn) {
moreBtn.onclick = function() {
chatPageLimit += 100;
rerenderRoom();
};
}
}
FS.Chat = {
hasActiveSelection: function() { return !!(FS._ChatActions && FS._ChatActions.hasSelection()); },
clearSelection: function() {
if (FS._ChatActions) FS._ChatActions.clearSelection();
if (lastContainer && FS.App && FS.App.activeSomityId) {
var s = FS.Auth.getSession();
if (s && s.user) FS.Chat.render(lastContainer, FS.Store.getSomityState(s.user.user_id, FS.App.activeSomityId));
}
},
prepareDeepLinkTarget: function(somityId, channel, peerUid) {
pendingDeepLink = {
somity_id: String(somityId || ''),
channel: String(channel || ''),
peer_uid: String(peerUid || '')
};
},
openDmWith: function(state, peerUid) {
var s = FS.Auth ? FS.Auth.getSession() : null;
var myUid = s && s.user ? s.user.user_id : '';
if (!peerUid || peerUid === myUid) return false; // Strict Self-DM block!
var peerM = (state && state.members || []).find(function(m) { return m.user_id === peerUid && m.status === 'active'; });
if (!peerM) return false;
topMode = 'dm';
activeDmPeer = { user_id: peerM.user_id, name: peerM.name, member_no: peerM.member_no };
replyTarget = null;
if (FS._ChatActions) FS._ChatActions.clearSelection();
if (lastContainer) FS.Chat.render(lastContainer, state);
return true;
},
isInDmRoom: function() { return topMode === 'dm' && !!activeDmPeer; },
exitDmRoom: function() {
if (topMode === 'dm' && activeDmPeer) {
activeDmPeer = null;
replyTarget = null;
if (FS._ChatActions) FS._ChatActions.clearSelection();
if (lastContainer && FS.App && FS.App.activeSomityId) {
var s = FS.Auth.getSession();
if (s && s.user) FS.Chat.render(lastContainer, FS.Store.getSomityState(s.user.user_id, FS.App.activeSomityId));
}
return true;
}
return false;
},
setChannel: function(ch) {
topMode = 'rooms';
activeChannel = ch || 'general';
activeDmPeer = null;
replyTarget = null;
if (FS._ChatActions) FS._ChatActions.clearSelection();
},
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
var hiddenSet = FS._ChatActions ? FS._ChatActions.getHiddenSet() : {};
return msgs.filter(function(m) {
return !hiddenSet[m.msg_id] && Number(m.created_at || 0) > lastSeen && m.sender_id !== userId;
}).length;
},
markSeen: function(userId, somityId, state) {
if (!userId || !somityId || !state) return;
var maxTs = (state.chat || []).reduce(function(acc, m) {
return Math.max(acc, Number(m.created_at || 0));
}, Date.now());
FS.Store.setTenant(userId, somityId, 'last_chat_seen_ts', maxTs);
if (global.FriendsBridge && typeof global.FriendsBridge.clearChatNotification === 'function') {
global.FriendsBridge.clearChatNotification(somityId);
}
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
if (FS._ChatActions && FS._ChatActions.isMsgDeleted(m)) return;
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
(state.payment_requests || []).slice(-12).forEach(function(pr) {
out.push({
id: 'N_PR_' + pr.req_id,
cat: 'finance',
title: 'পেমেন্ট রিকোয়েস্ট (' + (pr.status === 'approved' ? 'অনুমোদিত' : (pr.status === 'rejected' ? 'বাতিল' : 'পেন্ডিং')) + ')',
body: pr.member_name + ' • ' + FS.taka(pr.amount) + ' (' + pr.method + ')',
ts: Number(pr.updated_at || pr.created_at || 0)
});
});
(state.governance || []).slice(-10).forEach(function(g) {
out.push({
id: 'N_GV_' + g.gov_id,
cat: 'gov',
title: 'গভর্নেন্স: ' + g.title,
body: g.ref_no + ' • ' + g.record_date + ' (' + g.status + ')',
ts: Number(g.created_at || 0)
});
});
return out.sort(function(a, b) { return b.ts - a.ts; }).slice(0, 40);
}
var items = buildItems();
FS.UI.openModal('নোটিফিকেশন আর্কাইভ (' + FS.toBn(items.length) + ')',
'<div class="row-between" style="margin-bottom:8px;">' +
'<div class="chip-bar" style="padding:0;">' +
[['all', 'সব'], ['notice', 'নোটিশ'], ['finance', 'হিসাব'], ['gov', 'গভর্নেন্স']].map(function(c) {
return '<button class="chip-btn ' + (filterCat === c[0] ? 'active' : '') + '" data-ncat="' + c[0] + '">' + c[1] + '</button>';
}).join('') +
'</div>' +
'<button id="btn-n-markall" class="btn btn-sm btn-green">সব পঠিত</button>' +
'</div>' +
'<div id="notif-arch-list"></div>',
function(root) {
function draw() {
var filtered = filterCat === 'all' ? items : items.filter(function(x) { return x.cat === filterCat; });
document.getElementById('notif-arch-list').innerHTML = filtered.length === 0
? '<div class="neo-inset muted-center">এই ক্যাটাগরিতে কোনো নোটিফিকেশন নেই।</div>'
: filtered.map(function(it) {
var isRead = !!seenSet[it.id];
return '<div class="notif-arch-item ' + (isRead ? 'read' : '') + '">' +
'<div class="row-between"><strong>' + FS.esc(it.title) + '</strong><span class="muted" style="font-size:11px;">' + FS.formatDateBn(it.ts) + '</span></div>' +
'<div class="muted" style="margin-top:3px;">' + FS.esc(String(it.body || '').slice(0, 140)) + '</div>' +
'</div>';
}).join('');
}
draw();
root.querySelectorAll('[data-ncat]').forEach(function(b) {
b.onclick = function() {
filterCat = b.getAttribute('data-ncat');
root.querySelectorAll('[data-ncat]').forEach(function(x) { x.classList.toggle('active', x === b); });
draw();
};
});
document.getElementById('btn-n-markall').onclick = function() {
items.forEach(function(it) { seenSet[it.id] = Date.now(); });
FS.Store.setTenant(uid, sid, 'notif_seen_ids', seenSet);
FS.UI.toast('সব নোটিফিকেশন পঠিত হিসেবে চিহ্নিত হয়েছে ✓');
draw();
};
}
);
},
render: function(container, state) {
lastContainer = container;
var session0 = FS.Auth.getSession();
var uid0 = session0 && session0.user ? session0.user.user_id : '';
applyPendingDeepLink(state, uid0);
var rm = getRoomMeta(state);
FS.Chat.markSeen(rm.uid, rm.sid, state);
var soundOn = FS.getChatSound();
var allMsgs = (state.chat || []).slice().sort(function(a, b) {
return Number(a.created_at || 0) - Number(b.created_at || 0);
});
var headerHtml =
'<div class="row-between" style="margin-bottom:8px;gap:6px;">' +
'<div class="seg-tabs" style="flex:1;margin-bottom:0;">' +
'<button class="seg-tab ' + (topMode === 'recent' ? 'active' : '') + '" data-cmode="recent">সাম্প্রতিক</button>' +
'<button class="seg-tab ' + (topMode === 'rooms' ? 'active' : '') + '" data-cmode="rooms">গ্রুপ</button>' +
'<button class="seg-tab ' + (topMode === 'dm' ? 'active' : '') + '" data-cmode="dm">ইনবক্স</button>' +
'</div>' +
'<button id="btn-notif-arch" class="btn btn-icon" title="নোটিফিকেশন আর্কাইভ">🔔</button>' +
'<button id="btn-chat-sound" class="btn btn-icon" title="চ্যাট সাউন্ড">' + (soundOn ? '🔊' : '🔇') + '</button>' +
'</div>' +
'<div class="chat-search-row">' +
'<input id="chat-search-inp" class="neo-input" value="' + FS.esc(searchText) + '" placeholder="বার্তা বা সদস্যের নাম খুঁজুন..." style="padding:8px 12px;font-size:12.5px;" />' +
'</div>';
var inboxCtx = {
searchText: searchText,
displayFn: displayMsgText,
makeDmChannel: makeDmChannel,
bindCommonHeader: bindCommonHeader,
openDmPeer: function(peer) {
if (!peer || peer.user_id === rm.uid) return;
topMode = 'dm';
activeDmPeer = peer;
replyTarget = null;
chatPageLimit = 100;
if (FS._ChatActions) FS._ChatActions.clearSelection();
FS.Chat.render(container, state);
},
openRoomChannel: function(ch) {
topMode = 'rooms';
activeChannel = ch || 'general';
activeDmPeer = null;
replyTarget = null;
chatPageLimit = 100;
if (FS._ChatActions) FS._ChatActions.clearSelection();
FS.Chat.render(container, state);
}
};
if (topMode === 'recent' && FS._ChatInbox) {
FS._ChatInbox.renderRecentThreads(container, state, headerHtml, allMsgs, rm, inboxCtx);
} else if (topMode === 'dm' && !activeDmPeer && FS._ChatInbox) {
FS._ChatInbox.renderDmDirectory(container, state, headerHtml, allMsgs, rm, inboxCtx);
} else {
renderActiveRoom(container, state, headerHtml, rm);
}
}
};
function bindCommonHeader(container, state, inActiveRoom) {
container.querySelectorAll('[data-cmode]').forEach(function(b) {
b.onclick = function() {
topMode = b.getAttribute('data-cmode');
if (topMode !== 'dm') activeDmPeer = null;
replyTarget = null;
if (FS._ChatActions) FS._ChatActions.clearSelection();
FS.Chat.render(container, state);
};
});
var sInp = document.getElementById('chat-search-inp');
if (sInp) {
sInp.oninput = function(e) {
searchText = e.target.value;
if (inActiveRoom) {
FS.Chat.updateMessagesInPlace(state);
} else {
var pos = sInp.selectionStart || searchText.length;
FS.Chat.render(container, state);
var nextInp = document.getElementById('chat-search-inp');
if (nextInp) { nextInp.focus(); try { nextInp.setSelectionRange(pos, pos); } catch (err) {} }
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
function renderActiveRoom(container, state, headerHtml, rm) {
var built = buildMessagesHtml(state, rm);
var selectBarHtml = FS._ChatActions ? FS._ChatActions.renderSelectBarHtml(rm, built.msgMap) : '';
var roomSubTabsHtml = '';
if (rm.isDm) {
roomSubTabsHtml =
'<div class="glass-card row-between" style="padding:10px 13px;margin-bottom:10px;">' +
'<div><strong>' + FS.esc(activeDmPeer.name) + '</strong> <span class="badge badge-blue">🔒 এনক্রিপ্টেড DM</span></div>' +
'<div class="row-gap" style="gap:6px;">' +
'<button id="btn-dm-back" class="btn btn-sm">← ইনবক্স</button>' +
'<button id="btn-chat-clr" class="btn btn-sm">' + (built.clearedBefore > 0 ? 'রিসেট' : 'ক্লিয়ার') + '</button>' +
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
container.innerHTML = headerHtml + roomSubTabsHtml + selectBarHtml +
'<div class="neo-card" style="padding:13px;">' +
'<div id="chat-pin-slot">' + pinnedStripHtml + '</div>' +
'<div class="chat-list" id="chat-scroll">' + built.listHtml + '</div>' +
composerHtml +
'</div>';
var scrollEl = document.getElementById('chat-scroll');
if (scrollEl && !(FS._ChatActions && FS._ChatActions.hasSelection())) scrollEl.scrollTop = scrollEl.scrollHeight;
bindCommonHeader(container, state, true);
bindMessageActions(scrollEl, state, rm, built.msgMap);
if (FS._ChatActions) {
FS._ChatActions.bindSelectBar(container, state, rm, built.msgMap, displayMsgText, function(m) {
replyTarget = { msg_id: m.msg_id, sender_name: m.sender_name, text: displayMsgText(rm.sid, m) };
FS.Chat.render(container, state);
var inp = document.getElementById('chat-input');
if (inp) inp.focus();
}, function() {
var sNow = FS.Auth.getSession();
var latestSt = (sNow && sNow.user) ? FS.Store.getSomityState(sNow.user.user_id, rm.sid) : state;
FS.Chat.render(container, latestSt);
});
}
if (document.getElementById('btn-dm-back')) {
document.getElementById('btn-dm-back').onclick = function() {
activeDmPeer = null;
if (FS._ChatActions) FS._ChatActions.clearSelection();
FS.Chat.render(container, state);
};
}
if (document.getElementById('btn-chat-clr')) {
document.getElementById('btn-chat-clr').onclick = function() {
if (FS._ChatActions) {
FS._ChatActions.confirmClearChat(rm, built.clearedBefore > 0, function() {
FS.Chat.render(container, state);
});
}
};
}
container.querySelectorAll('[data-ch]').forEach(function(b) {
b.onclick = function() {
activeChannel = b.getAttribute('data-ch');
chatPageLimit = 100;
replyTarget = null;
if (FS._ChatActions) FS._ChatActions.clearSelection();
FS.Chat.render(container, state);
};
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
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
FS.Reports = {
computeReceiptCode: function(tx) {
if (!tx) return '';
var seed = String(tx.tx_id || '') + '|' + String(tx.amount || 0) + '|' + String(tx.created_at || 0);
return computeReceiptHash(seed);
},
openAgmReportBookModal: function(state) {
var st = (state && state.settings) || {};
var c = FS.LedgerCalc ? FS.LedgerCalc.compute(state) : {};
var ext = FS._HomeHubs ? FS._HomeHubs.computeExtended(state, c) : { totalShares: 0, profitPerShare: 0, profitPerLakh: 0, aSum: {}, banks: [], bMap: {} };
var curYr = String(new Date().getFullYear());
var canSeeAllMems = ['owner', 'admin', 'cashier', 'auditor'].indexOf(state.role) !== -1 || FS.hasPerm(state, 'can_view_audit');
var committee = Array.isArray(st.committee) ? st.committee : [];
var activeMems = c.activeMembers || [];
var assetsRows = (state.assets || []).filter(function(a) { return a.status === 'active'; }).map(function(a) {
var paid = Math.round(Number(a.paid_amount !== undefined && a.paid_amount !== '' ? a.paid_amount : (a.principal || 0)));
return '<tr><td>' + FS.esc(a.title) + '</td><td>' + FS.esc(a.sector || a.kind) + '</td><td><strong>' + FS.taka(paid) + '</strong></td><td>' + FS.taka(a.actual_profit || 0) + '</td></tr>';
}).join('') || '<tr><td colspan="4" class="muted-center">কোনো সক্রিয় বিনিয়োগ বা সম্পদ নেই</td></tr>';
var memRows = canSeeAllMems
? activeMems.map(function(m, idx) {
var pr = Math.round((c.memberPrincipal && c.memberPrincipal[m.member_id]) || 0);
var dv = Math.round((c.memberDividend && c.memberDividend[m.member_id]) || 0);
var ms = FS.SmartPay ? FS.SmartPay.computeMemberStatus(state, m) : { effectiveShares: m.shares || 1 };
return '<tr><td>' + FS.toBn(idx + 1) + '</td><td><strong>' + FS.esc(m.name) + '</strong> (#' + FS.padMemberNo(m.member_no) + ')</td><td>' + FS.toBn(ms.effectiveShares) + '</td><td>' + FS.taka(pr) + '</td><td>' + FS.taka(dv) + '</td><td><strong>' + FS.taka(pr + dv) + '</strong></td></tr>';
}).join('')
: '<tr><td colspan="6" class="muted-center">সদস্য তালিকা শুধুমাত্র অ্যাডমিন/কমিটির জন্য দৃশ্যমান (প্রাইভেসি সুরক্ষিত)</td></tr>';
var sigHtml =
'<div class="grid-2" style="margin-top:18px;gap:14px;text-align:center;">' +
'<div class="neo-inset" style="padding:12px;">' +
(st.seal_data_url ? '<img src="' + FS.esc(st.seal_data_url) + '" width="56" height="56" style="border-radius:10px;object-fit:contain;margin-bottom:4px;" alt="" /><br/>' : '<div style="height:36px;"></div>') +
'<div style="border-top:1px solid #64748B;padding-top:4px;font-weight:700;font-size:12px;">সভাপতি / প্রতিষ্ঠাতা</div>' +
'<div class="muted" style="font-size:11px;">' + FS.esc((committee[0] && committee[0].name) || 'স্বাক্ষর ও সিল') + '</div>' +
'</div>' +
'<div class="neo-inset" style="padding:12px;">' +
(st.signature_data_url ? '<img src="' + FS.esc(st.signature_data_url) + '" width="88" height="44" style="object-fit:contain;margin-bottom:4px;" alt="" /><br/>' : '<div style="height:36px;"></div>') +
'<div style="border-top:1px solid #64748B;padding-top:4px;font-weight:700;font-size:12px;">কোষাধ্যক্ষ / সম্পাদক</div>' +
'<div class="muted" style="font-size:11px;">' + FS.esc((committee[1] && committee[1].name) || 'স্বাক্ষর ও তারিখ') + '</div>' +
'</div>' +
'</div>';
FS.UI.openModal('বার্ষিক সাধারণ সভা (AGM) রিপোর্ট বই — ' + FS.toBn(curYr),
'<div style="text-align:center;margin-bottom:12px;">' +
'<img src="' + FS.esc(st.icon_data_url || './icon-192.png') + '" width="54" height="54" style="border-radius:14px;object-fit:cover;" alt="" />' +
'<h3 style="margin:6px 0 2px;">' + FS.esc(st.name || 'ফ্রেন্ডস সমবায় সমিতি') + '</h3>' +
'<div class="muted">বার্ষিক সাধারণ সভা (AGM) পূর্ণাঙ্গ আর্থিক প্রতিবেদন • তারিখ: ' + FS.formatDateBn(Date.now()) + '</div>' +
'<span class="badge ' + (c.doubleEntryOk ? 'badge-green' : 'badge-coral') + '" style="margin-top:5px;">' + (c.doubleEntryOk ? 'ডাবল-এন্ট্রি ব্যালেন্স ১০০% মিল ✓' : 'ব্যালেন্স অমিল') + '</span>' +
'</div>' +
'<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
'<strong style="display:block;margin-bottom:6px;">১. আর্থিক সারসংক্ষেপ</strong>' +
'<div class="home-hub-line"><span>সর্বমোট সম্পদ (তহবিল)</span><strong>' + FS.taka(c.totalFund) + '</strong></div>' +
'<div class="home-hub-line"><span>হাতে নগদ + ৪ ওয়ালেট</span><strong>' + FS.taka(c.liquidTotal) + '</strong></div>' +
'<div class="home-hub-line"><span>মোট বিনিয়োগ (প্রকল্প + FDR + জমি)</span><strong>' + FS.taka(ext.totalInvestDisplay || c.assetNetInvested) + '</strong></div>' +
'<div class="home-hub-line"><span>সমিতির ঋণ পাওনা / দেনা</span><strong>' + FS.taka(c.totalLoansReceivable) + ' / ' + FS.taka(c.totalLoansPayable) + '</strong></div>' +
'<div class="home-hub-line"><span>বণ্টনযোগ্য নিট লাভ (প্রতি শেয়ার: ' + FS.taka(ext.profitPerShare || 0) + ')</span><strong style="color:var(--accent-green);">' + FS.taka(c.netProfit) + '</strong></div>' +
((c.welfareBalance || 0) > 0 ? '<div class="home-hub-line"><span>কল্যাণ ও জরুরি তহবিল স্থিতি</span><strong>' + FS.taka(c.welfareBalance) + '</strong></div>' : '') +
'</div>' +
'<div style="font-weight:700;margin:8px 0 4px;font-size:13px;">২. সক্রিয় বিনিয়োগ ও সম্পদের বিবরণী</div>' +
'<div class="tbl-wrap" style="margin-bottom:10px;"><table class="neo-table"><thead><tr><th>শিরোনাম</th><th>খাত</th><th>মূলধন</th><th>লাভ/ক্ষতি</th></tr></thead><tbody>' + assetsRows + '</tbody></table></div>' +
'<div style="font-weight:700;margin:8px 0 4px;font-size:13px;">৩. সদস্যভিত্তিক মূলধন ও লভ্যাংশ (' + FS.toBn(activeMems.length) + ' জন • ' + FS.toBn(ext.totalShares || 0) + ' শেয়ার)</div>' +
'<div class="tbl-wrap"><table class="neo-table"><thead><tr><th>#</th><th>সদস্য</th><th>শেয়ার</th><th>মূল জমা</th><th>লভ্যাংশ</th><th>মোট</th></tr></thead><tbody>' + memRows + '</tbody></table></div>' +
sigHtml +
'<button id="btn-agm-do-print" class="btn btn-coral no-print" style="width:100%;margin-top:14px;">বার্ষিক AGM রিপোর্ট বই প্রিন্ট / PDF সেভ করুন ✓</button>',
function() {
document.getElementById('btn-agm-do-print').onclick = function() { FS.Reports.printStatementPdf(state); };
}
);
},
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
var grad = ctx.createLinearGradient(0, 0, 540, 710);
grad.addColorStop(0, '#F8FBFE');
grad.addColorStop(1, '#E6EDF5');
ctx.fillStyle = grad;
ctx.fillRect(0, 0, 540, 710);
ctx.strokeStyle = '#CBD5E1';
ctx.lineWidth = 4;
ctx.strokeRect(18, 18, 504, 674);
var barGrad = ctx.createLinearGradient(18, 18, 522, 18);
barGrad.addColorStop(0, '#FF8E53');
barGrad.addColorStop(1, '#FA5238');
ctx.fillStyle = barGrad;
ctx.fillRect(18, 18, 504, 12);
var logoImg = await FS.UI.loadImage(st.icon_data_url || './icon-192.png');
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
ctx.fillStyle = '#ECFDF5';
ctx.fillRect(40, 446, 460, 64);
ctx.strokeStyle = '#10B981';
ctx.lineWidth = 2;
ctx.strokeRect(40, 446, 460, 64);
ctx.fillStyle = '#059669';
ctx.font = 'bold 27px sans-serif';
ctx.textAlign = 'center';
ctx.fillText('মোট টাকা: ' + FS.taka(tx.amount), 270, 484);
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
var sealImg = await FS.UI.loadImage(st.seal_data_url);
if (sealImg) {
ctx.drawImage(sealImg, 48, 558, 76, 76);
} else {
ctx.strokeStyle = '#94A3B8';
ctx.beginPath(); ctx.arc(86, 596, 33, 0, Math.PI * 2); ctx.stroke();
ctx.fillStyle = '#64748B'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
ctx.fillText('অফিশিয়াল', 86, 593); ctx.fillText('সিল', 86, 608);
}
var sigImg = await FS.UI.loadImage(st.signature_data_url);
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
var bMapC = FS.BankInvest ? FS.BankInvest.computeBankBalances(state) : {};
rows = [['খাত / ধরন', 'বিবরণ', 'অবস্থা', 'মূলধন / পরিশোধ (৳)', 'বাকি / বাজারমূল্য (৳)', 'লাভ / ক্ষতি (৳)']];
rows.push(['হাতে নগদ', 'সমিতির হাতে নগদ ওয়ালেট', 'সক্রিয়', Math.round(c.wallets.cash), 0, 0]);
if (c.wallets.bkash + c.wallets.nagad > 0) {
rows.push(['মোবাইল ব্যাংকিং', 'বিকাশ + নগদ অ্যাপ', 'সক্রিয়', Math.round(c.wallets.bkash + c.wallets.nagad), 0, 0]);
}
var bListC = (state.bank_accounts || []).filter(function(b) { return b.status !== 'closed'; });
if (bListC.length) {
bListC.forEach(function(b) {
rows.push(['ব্যাংক ব্যালেন্স', b.bank_name + (b.acct_last4 ? (' (..' + b.acct_last4 + ')') : ''), 'সক্রিয়', Math.round(bMapC[b.bank_id] || 0), 0, 0]);
});
} else {
rows.push(['ব্যাংক ওয়ালেট', 'সমিতির ব্যাংক ব্যালেন্স', 'সক্রিয়', Math.round(c.wallets.bank), 0, 0]);
}
(state.assets || []).forEach(function(a) {
var paidA = Math.round(Number(a.paid_amount !== undefined && a.paid_amount !== '' ? a.paid_amount : (a.principal || 0)));
var remOrMkt = a.kind === 'land' ? Math.max(0, Math.round(Number(a.principal || 0) - paidA)) : Math.round(Number(a.market_value || 0));
var kLbl = a.kind === 'bank_fdr' ? 'সক্রিয় FDR' : (a.kind === 'land' ? 'জমি' : 'সাধারণ বিনিয়োগ');
rows.push([kLbl, a.title + (a.sector ? (' (' + a.sector + ')') : ''), a.status === 'active' ? 'সক্রিয়' : a.status, paidA, remOrMkt, Math.round(Number(a.actual_profit || 0))]);
});
rows.push(['ঋণ পাওনা', 'সদস্য/বহিরাগত চলমান ঋণ (' + FS.toBn(c.activeLoansCount) + 'টি)', 'চলমান', c.totalLoansReceivable, 0, 0]);
rows.push(['সর্বমোট সম্পদ', 'নগদ + ব্যাংক + বিনিয়োগ + ঋণ পাওনা', 'হালনাগাদ', c.totalFund, 0, c.netProfit]);
waLines.push('হাতে নগদ: ' + FS.taka(c.wallets.cash) + ' • ব্যাংক: ' + FS.taka(c.wallets.bank));
waLines.push('মোট বিনিয়োগ: ' + FS.taka(c.assetNetInvested) + ' • ঋণ পাওনা: ' + FS.taka(c.totalLoansReceivable));
waLines.push('সর্বমোট সম্পদ: ' + FS.taka(c.totalFund) + ' • নিট লাভ: ' + FS.taka(c.netProfit));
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
if (['office_income', 'office_expense', 'fine', 'invest_profit', 'invest_loss', 'welfare_in', 'welfare_out', 'dividend_cash'].indexOf(t.type) !== -1) {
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
'<button id="btn-rc-pdf" class="btn btn-sm btn-coral">রিপোর্ট প্রিন্ট / PDF</button>' +
'<button id="btn-rc-xls" class="btn btn-sm btn-gold">৪-শিট Excel (.xls)</button>' +
'</div>' +
'<div class="grid-2" style="margin-top:6px;">' +
'<button id="btn-rc-agm-book" class="btn btn-sm btn-blue">AGM রিপোর্ট বই (PDF)</button>' +
'<button id="btn-rc-verify" class="btn btn-sm">রসিদ যাচাই</button>' +
'</div>' +
'<button id="btn-rc-aud" class="btn btn-sm" style="width:100%;margin-top:6px;">অডিট লগ CSV ডাউনলোড</button>' +
'<hr style="border:none;border-top:1px solid rgba(148,163,184,0.25);margin:14px 0;" />' +
'<div style="font-weight:700;margin-bottom:4px;">সদস্যভিত্তিক ১২-মাসের বার্ষিক স্টেটমেন্ট</div>' +
'<div class="grid-2">' +
'<div><label class="field-lbl">সদস্য</label><select id="ms-mem" class="neo-select">' +
activeMems.map(function(m) { return '<option value="' + FS.esc(m.member_id) + '">' + FS.esc(m.name) + ' (#' + FS.padMemberNo(m.member_no) + ')</option>'; }).join('') +
'</select></div>' +
'<div><label class="field-lbl">বছর</label><input id="ms-yr" type="number" class="neo-input" value="' + curYr + '" /></div>' +
'</div>' +
'<div class="grid-2" style="margin-top:10px;">' +
'<button id="btn-ms-pdf" class="btn btn-sm btn-blue">১২-মাস PDF / প্রিন্ট</button>' +
'<button id="btn-ms-wa" class="btn btn-sm btn-green">১২-মাস WhatsApp</button>' +
'</div>' +
'<button id="btn-ms-csv" class="btn btn-sm btn-coral" style="width:100%;margin-top:6px;">১২-মাস Excel (CSV) ডাউনলোড</button>',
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
document.getElementById('btn-rc-pdf').onclick = function() {
var d = buildReportData(document.getElementById('rc-kind').value);
var hdr = d.rows[0] || [];
var body = d.rows.slice(1);
FS.UI.openModal(d.title + ' — প্রিন্ট প্রিভিউ',
'<div class="neo-inset" style="margin-bottom:8px;"><strong>' + FS.esc(state.settings.name || 'সমিতি') + '</strong> • তারিখ: ' + FS.formatDateBn(Date.now()) + '</div>' +
'<div class="tbl-wrap"><table class="neo-table"><thead><tr>' + hdr.map(function(h) { return '<th>' + FS.esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
body.map(function(r) { return '<tr>' + r.map(function(c) { return '<td>' + FS.esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') +
'</tbody></table></div>' +
'<button id="btn-rc-do-print" class="btn btn-coral no-print" style="width:100%;margin-top:12px;">প্রিন্ট / PDF সেভ করুন</button>',
function() {
document.getElementById('btn-rc-do-print').onclick = function() { FS.Reports.printStatementPdf(state); };
}
);
};
document.getElementById('btn-rc-xls').onclick = function() { FS.Reports.exportExcel(state); };
document.getElementById('btn-rc-agm-book').onclick = function() { FS.Reports.openAgmReportBookModal(state); };
document.getElementById('btn-rc-verify').onclick = function() { if (FS._DayTools) FS._DayTools.openReceiptVerifierModal(state); };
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
document.getElementById('btn-ms-pdf').onclick = function() {
var d = buildAnnualMemberRows();
if (!d.mem) return;
var cNow = FS.LedgerCalc.compute(state);
var prin = Math.round(cNow.memberPrincipal[d.mem.member_id] || 0);
var divE = Math.round(cNow.memberDividend[d.mem.member_id] || 0);
var ms = FS.SmartPay ? FS.SmartPay.computeMemberStatus(state, d.mem) : null;
FS.UI.openModal('বার্ষিক স্টেটমেন্ট (' + FS.toBn(d.yr) + ') — ' + d.mem.name,
'<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
'<div><strong>' + FS.esc(state.settings.name || 'সমিতি') + '</strong></div>' +
'<div class="muted">সদস্য: ' + FS.esc(d.mem.name) + ' (#' + FS.padMemberNo(d.mem.member_no) + ') • মোবাইল: ' + FS.toBn(d.mem.phone) + '</div>' +
'<div class="row-between" style="margin-top:6px;"><span>সর্বমোট মূল জমা: <strong>' + FS.taka(prin) + '</strong></span><span>শেয়ার: <strong>' + FS.toBn(ms ? ms.effectiveShares : (d.mem.shares || 1)) + '</strong></span></div>' +
'<div class="row-between" style="margin-top:3px;"><span>অর্জিত লভ্যাংশ: <strong style="color:var(--accent-green);">' + FS.taka(divE) + '</strong></span><span>সর্বমোট পাওনা: <strong style="color:var(--accent-blue);">' + FS.taka(prin + divE) + '</strong></span></div>' +
'</div>' +
'<div class="tbl-wrap"><table class="neo-table"><thead><tr><th>মাস</th><th>পিরিয়ড</th><th>জমা (৳)</th></tr></thead><tbody>' +
d.rows.slice(1).map(function(r) {
return '<tr><td><strong>' + FS.esc(r[0]) + '</strong></td><td>' + FS.toBn(r[1] || '-') + '</td><td><strong>' + FS.taka(r[2]) + '</strong></td></tr>';
}).join('') +
'</tbody></table></div>' +
'<button id="btn-ms-do-print" class="btn btn-coral no-print" style="width:100%;margin-top:12px;">স্টেটমেন্ট প্রিন্ট / PDF সেভ করুন</button>',
function() {
document.getElementById('btn-ms-do-print').onclick = function() { FS.Reports.printStatementPdf(state); };
}
);
};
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
var isSuper = FS.Auth && FS.Auth.isAppAdmin();
if (!isOwner && !isSuper) {
slot.innerHTML = '<div class="neo-card muted-center">সমিতির ব্যাকআপ ও রিস্টোর শুধু সমিতি অ্যাডমিন (Owner) এবং অ্যাপ অ্যাডমিন পরিচালনা করতে পারবেন।</div>';
return;
}
var pending = FS.Sync ? FS.Sync.getPendingCount(uid, somityId) : 0;
slot.innerHTML =
'<div class="neo-card">' +
'<div class="row-between" style="margin-bottom:8px;">' +
'<div><h3 style="margin:0;">অফলাইন সিঙ্ক ও স্ট্যাটাস</h3>' +
'<div class="muted">' + (pending > 0 ? FS.toBn(pending) + 'টি এন্ট্রি ক্লাউডে পাঠানোর অপেক্ষায়' : 'সব ডেটা ক্লাউডের সাথে সিঙ্ক আছে ✓') + '</div></div>' +
'<span class="badge ' + (pending > 0 ? 'badge-coral' : 'badge-green') + '">' + (pending > 0 ? 'পেন্ডিং' : 'সিঙ্কড ✓') + '</span>' +
'</div>' +
'<div class="grid-2">' +
'<button id="btn-bk-flush" class="btn btn-blue">' + FSIcons.svg('sync', 15) + ' এখনই সিঙ্ক</button>' +
'<button id="btn-bk-bat" class="btn btn-sm">' + FSIcons.svg('bell', 15) + ' ব্যাটারি সুরক্ষা</button>' +
'</div>' +
'</div>' +
'<div class="neo-card">' +
'<h3 style="margin:0 0 6px;">৮-স্লট স্মার্ট ড্রাইভ ব্যাকআপ সিস্টেম</h3>' +
'<div class="neo-inset" style="margin-bottom:10px;font-size:12px;">' +
'<div>• <strong>গত মাস:</strong> ১টি স্থায়ী মাসিক ব্যাকআপ</div>' +
'<div style="margin-top:3px;">• <strong>চলতি মাস:</strong> ৭, ১৫ ও ২১ তারিখের ৩টি ব্যাকআপ</div>' +
'<div style="margin-top:3px;">• <strong>আজকের দিন:</strong> ৬ ঘণ্টা পরপর ৪টি রোলিং ব্যাকআপ (০০:০০, ০৬:০০, ১২:০০, ১৮:০০)</div>' +
'<div class="muted" style="margin-top:5px;">নিরাপত্তা: কোনো ব্যাকআপ রিস্টোর করতে হলে নিচের তালিকা থেকে আবেদন করুন — অ্যাপ অ্যাডমিন অনুমোদন দিলেই সেফটি কপি রেখে রিস্টোর সম্পন্ন হবে।</div>' +
'</div>' +
'<div class="grid-2">' +
'<button id="btn-bk-cloud" class="btn btn-coral">' + FSIcons.svg('upload', 15) + ' এখনই স্মার্ট ব্যাকআপ</button>' +
'<button id="btn-bk-json" class="btn btn-gold">' + FSIcons.svg('download', 15) + ' ফোনে JSON সেভ</button>' +
'</div>' +
'<button id="btn-bk-mydrive" class="btn btn-green" style="width:100%;margin-top:8px;">' + FSIcons.svg('upload', 15) + ' Save to My Google Drive (এনক্রিপ্টেড .fsbak)</button>' +
(isSuper
? '<label class="field-lbl" style="margin-top:14px;">ডাইরেক্ট .fsbak বা .json রিস্টোর (Super Admin Only)</label>' +
'<input id="inp-bk-restore" type="file" accept=".json,.fsbak,application/json,text/plain" class="neo-input" />'
: '') +
'</div>' +
'<div class="neo-card" style="border:1.5px solid rgba(245,158,11,0.35);">' +
'<h3 style="margin:0 0 6px;">রিস্টোর আবেদনের অবস্থা</h3>' +
'<div id="rst-req-status-slot" class="muted">স্ট্যাটাস লোড হচ্ছে...</div>' +
'</div>' +
'<div class="neo-card">' +
'<div class="row-between" style="margin-bottom:8px;">' +
'<h3 style="margin:0;">সংরক্ষিত ৮-স্লট ব্যাকআপ তালিকা</h3>' +
'<span class="badge badge-blue">' + (FS.Api.isCloudMode() ? 'Google Drive' : 'লোকাল ভল্ট') + '</span>' +
'</div>' +
'<div id="bk-list-slot" class="muted">লোড হচ্ছে...</div>' +
'</div>' +
'<div class="neo-card" style="border:1.5px solid rgba(59,130,246,0.28);">' +
'<div class="row-between" style="margin-bottom:6px;">' +
'<div><h3 style="margin:0;">স্ট্যান্ডঅ্যালোন Google Sheet ও Excel হ্যান্ডওভার</h3>' +
'<div class="muted">৫টি বাংলা সারসংক্ষেপ + প্রতিটি সদস্যের আলাদা খতিয়ান পেজসহ সম্পূর্ণ স্বাধীন শিট</div></div>' +
'<button id="btn-sheet-rebuild" class="btn btn-sm btn-blue">শিট রি-বিল্ড</button>' +
'</div>' +
'<div id="ho-status-slot" class="muted" style="margin-top:8px;">স্ট্যাটাস লোড হচ্ছে...</div>' +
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
document.getElementById('btn-bk-cloud').onclick = async function() {
var btn = document.getElementById('btn-bk-cloud');
btn.disabled = true; btn.textContent = 'ব্যাকআপ হচ্ছে...';
var r = await FS.Api.call('backup_create', { somity_id: somityId });
btn.disabled = false;
FS.UI.toast(r.ok ? (r.message || ('ব্যাকআপ সেভ হয়েছে: ' + r.file_name)) : (r.error || 'ব্যাকআপ ব্যর্থ'));
FS.Reports.renderBackupPanel(slot, state);
};
document.getElementById('btn-bk-json').onclick = function() {
var exportPayload = Object.assign({ somity_id: somityId, exported_at: Date.now(), version: FS.APP_VERSION }, state);
var json = JSON.stringify(exportPayload, null, 2);
var fname = 'friends_somity_' + somityId + '_' + FS.curPeriod() + '.json';
if (global.FriendsBridge && typeof global.FriendsBridge.saveTextFile === 'function') {
global.FriendsBridge.saveTextFile(fname, json, 'application/json');
} else {
var blob = new Blob([json], { type: 'application/json' });
var a = document.createElement('a');
a.href = URL.createObjectURL(blob); a.download = fname; a.click();
setTimeout(function() { URL.revokeObjectURL(a.href); }, 1500);
}
FS.UI.toast('JSON ব্যাকআপ সেভ হয়েছে ✓');
};
document.getElementById('btn-bk-mydrive').onclick = function() {
FS.UI.openModal('Save to My Google Drive (.fsbak)',
'<div class="neo-inset muted" style="margin-bottom:10px;">একটি গোপন ব্যাকআপ পাসওয়ার্ড দিন (কমপক্ষে ৪ অক্ষর)। ফাইলটি এনক্রিপ্ট হয়ে আপনার নিজের Gmail ড্রাইভে সেভ হবে।</div>' +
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
FS.UI.toast('এনক্রিপ্টেড .fsbak প্রস্তুত — Save to Drive দিন ✓');
};
}
);
};
var inp = document.getElementById('inp-bk-restore');
if (inp && isSuper) {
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
document.getElementById('btn-sheet-rebuild').onclick = async function() {
var rbBtn = document.getElementById('btn-sheet-rebuild');
rbBtn.disabled = true; rbBtn.textContent = 'আপডেট হচ্ছে...';
var r = await FS.Api.call('sheet_rebuild', { somity_id: somityId });
rbBtn.disabled = false; rbBtn.textContent = 'শিট রি-বিল্ড';
FS.UI.toast(r.ok ? r.message : (r.error || 'রি-বিল্ড ব্যর্থ'));
};
renderHandoverStatusBox(document.getElementById('ho-status-slot'), state, somityId, isOwner);
var rstBox = document.getElementById('rst-req-status-slot');
async function drawRestoreStatus() {
var stR = await FS.Api.call('backup_restore_status', { somity_id: somityId });
var rr = stR && stR.ok ? stR.restore_request : null;
if (!rr) {
rstBox.innerHTML = '<div class="muted">কোনো রিস্টোর আবেদন নেই। নিচের যেকোনো ব্যাকআপ স্লট থেকে "রিস্টোর আবেদন" চাপতে পারবেন।</div>';
return;
}
var bCls = rr.status === 'approved' ? 'badge-green' : (rr.status === 'rejected' ? 'badge-coral' : 'badge-blue');
var bTxt = rr.status === 'approved' ? 'রিস্টোর সম্পন্ন ✓' : (rr.status === 'rejected' ? 'বাতিল' : 'অ্যাপ অ্যাডমিন অনুমোদনের অপেক্ষায়');
rstBox.innerHTML =
'<div class="neo-inset">' +
'<div class="row-between"><strong>' + FS.esc(rr.file_name) + '</strong><span class="badge ' + bCls + '">' + bTxt + '</span></div>' +
'<div class="muted" style="margin-top:4px;">আবেদনের তারিখ: ' + FS.formatDateBn(rr.created_at) + (rr.reason ? ' • কারণ: ' + FS.esc(rr.reason) : '') + '</div>' +
(rr.admin_note ? '<div class="muted" style="margin-top:3px;">অ্যাপ অ্যাডমিন নোট: ' + FS.esc(rr.admin_note) + '</div>' : '') +
'</div>';
}
drawRestoreStatus();
var listSlot = document.getElementById('bk-list-slot');
var lr = await FS.Api.call('backup_list', { somity_id: somityId });
if (!lr.ok || !(lr.backups || []).length) {
listSlot.innerHTML = '<div class="muted-center">এখনো কোনো স্ন্যাপশট নেই। উপরে "এখনই স্মার্ট ব্যাকআপ" বাটনে ট্যাপ করুন।</div>';
return;
}
listSlot.innerHTML = lr.backups.map(function(b) {
var kb = b.size ? Math.max(1, Math.round(Number(b.size) / 1024)) + ' KB' : '';
return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
'<div>' +
'<span class="badge badge-blue" style="margin-bottom:3px;">' + FS.esc(b.slot_label || 'স্মার্ট ব্যাকআপ') + '</span>' +
'<div style="font-weight:700;font-size:12.5px;">' + FS.esc(b.name) + '</div>' +
'<div class="muted">' + FS.formatDateBn(b.created_at) + (kb ? ' • ' + kb : '') + '</div>' +
'</div>' +
'<button class="btn btn-sm btn-gold" data-rst-req="' + FS.esc(b.file_id) + '" data-rst-name="' + FS.esc(b.name) + '">' + (isSuper ? 'রিস্টোর' : 'রিস্টোর আবেদন') + '</button>' +
'</div>';
}).join('');
listSlot.querySelectorAll('[data-rst-req]').forEach(function(btn) {
btn.onclick = function() {
var fid = btn.getAttribute('data-rst-req');
var fname = btn.getAttribute('data-rst-name');
FS.UI.openModal(isSuper ? 'সরাসরি রিস্টোর (Super Admin)' : 'অ্যাপ অ্যাডমিনের কাছে রিস্টোর আবেদন',
'<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">ব্যাকআপ ফাইল: <strong>' + FS.esc(fname) + '</strong><br/>রিস্টোর করার আগে সিস্টেম বর্তমান ডেটার একটি সেফটি কপি অটো সংরক্ষণ করবে।</div>' +
'<label class="field-lbl">রিস্টোর করার কারণ *</label>' +
'<input id="rr-reason" class="neo-input" placeholder="যেমন: ভুলবশত কিছু এন্ট্রি ডিলিট হয়েছে" />' +
'<button id="btn-rr-send" class="btn btn-coral" style="width:100%;margin-top:14px;">' + (isSuper ? 'এখনই রিস্টোর করুন' : 'রিস্টোর আবেদন পাঠান') + '</button>',
function() {
document.getElementById('btn-rr-send').onclick = async function() {
var rsn = document.getElementById('rr-reason').value.trim();
var b = document.getElementById('btn-rr-send');
b.disabled = true; b.textContent = 'প্রসেস হচ্ছে...';
var res = await FS.Api.call('backup_restore_request', { somity_id: somityId, file_id: fid, file_name: fname, reason: rsn || 'সমিতি অ্যাডমিনের অনুরোধ' });
b.disabled = false;
FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
if (res.ok) {
FS.UI.closeModal();
drawRestoreStatus();
if (res.status === 'approved') FS.App.refreshActive(true);
}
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
(function(global) {
'use strict';
var FS = global.FS = global.FS || {};
FS.App = {
activeSomityId: null,
activeTab: 'home',
inAppAdmin: false,
chatPollTimer: null,
lastKnownMsgCount: 0,
hideBootSplash: function() {
var sp = document.getElementById('fs-boot-splash');
if (sp) {
sp.style.opacity = '0';
setTimeout(function() { if (sp && sp.parentNode) sp.parentNode.removeChild(sp); }, 180);
}
},
init: function() {
FS.setTheme(FS.getTheme());
if (global.FriendsBridge && typeof global.FriendsBridge.saveApiConfig === 'function') {
global.FriendsBridge.saveApiConfig(FS.getApiUrl());
}
if (global.FriendsBridge && typeof global.FriendsBridge.isVoiceNotifEnabled === 'function' && FS.Store) {
FS.Store.setGlobal('voice_notif_enabled', !!global.FriendsBridge.isVoiceNotifEnabled());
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
var sNow = FS.Auth ? FS.Auth.getSession() : null;
var uidNow = sNow && sNow.user ? sNow.user.user_id : '';
var pendNow = (uidNow && FS.App.activeSomityId && FS.Sync) ? FS.Sync.getPendingCount(uidNow, FS.App.activeSomityId) : 0;
if (pendNow > 0) {
FS.App.openSyncQueueModal(FS.App.activeSomityId);
} else {
FS.UI.toast('সিঙ্ক হচ্ছে...');
FS.App.refreshActive(true);
}
};
syncBtn.oncontextmenu = function(e) {
if (e && e.preventDefault) e.preventDefault();
if (FS.App.activeSomityId) FS.App.openSyncQueueModal(FS.App.activeSomityId);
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
var hadSessionAtBoot = !!(FS.Auth && FS.Auth.getSession());
if (!FS.App._autoRouteIfEligible()) {
FS.App.route();
}
FS.App.hideBootSplash();
if (FS.Store && typeof FS.Store.ready === 'function') {
FS.Store.ready().then(function() {
var nowHasSession = !!(FS.Auth && FS.Auth.getSession());
if (!hadSessionAtBoot && nowHasSession) {
if (!FS.App._autoRouteIfEligible()) FS.App.route();
} else if (FS.App.activeSomityId) {
FS.App.renderCurrentTab();
}
}).catch(function() {});
}
},
updateHeader: function() {
var modeBtn = document.getElementById('btn-mode-toggle');
if (modeBtn) modeBtn.textContent = FS.getUiMode() === 'pro' ? 'Pro' : 'Simple';
var themeBtn = document.getElementById('btn-theme-toggle');
if (themeBtn) themeBtn.innerHTML = FSIcons.svg(FS.getTheme() === 'dark-glass' ? 'sun' : 'moon', 18);
},
openSyncQueueModal: function(somityId) {
var session = FS.Auth ? FS.Auth.getSession() : null;
var sid = somityId || FS.App.activeSomityId;
if (!session || !session.user || !sid) return;
var uid = session.user.user_id;
var q = FS.Store.getQueue(uid, sid) || [];
var KIND_LABELS = {
ledger_add: 'লেনদেন / কিস্তি এন্ট্রি',
ledger_void: 'লেনদেন বাতিল (Void)',
loan_create: 'নতুন ঋণ এন্ট্রি',
loan_repay: 'ঋণের কিস্তি পরিশোধ',
dividend_distribute: 'লভ্যাংশ বণ্টন',
scheme_upsert: 'টান / DPS / FDR আপডেট',
chat_send: 'চ্যাট বার্তা',
chat_react: 'চ্যাট রিঅ্যাকশন',
chat_pin: 'নোটিশ পিন',
poll_vote: 'ভোট প্রদান'
};
var rowsHtml = q.length === 0
? '<div class="neo-inset muted-center" style="color:var(--accent-green);font-weight:700;">কোনো অফলাইন পেন্ডিং এন্ট্রি নেই — সব ডেটা সিঙ্কড ✓</div>'
: q.map(function(op) {
var p = op.payload || {};
var desc = p.amount ? (FS.taka(p.amount) + (p.period ? ' • ' + FS.toBn(p.period) : '')) : (p.text ? String(p.text).slice(0, 45) : (p.note || ''));
return '<div class="neo-inset row-between" style="margin-bottom:7px;font-size:12px;gap:8px;">' +
'<div><strong>' + FS.esc(KIND_LABELS[op.kind] || op.kind) + '</strong>' +
(desc ? '<div class="muted">' + FS.esc(desc) + '</div>' : '') +
'<div class="muted" style="font-size:11px;">' + FS.formatDateBn(op.created_at || Date.now()) + '</div></div>' +
'<button type="button" class="btn btn-sm btn-danger" data-sq-del="' + FS.esc(op.client_uuid) + '">মুছুন</button>' +
'</div>';
}).join('');
FS.UI.openModal('অফলাইন সিঙ্ক কিউ (' + FS.toBn(q.length) + ')',
'<div class="muted" style="margin-bottom:10px;font-size:12px;">নেট না থাকলে এন্ট্রিগুলো এখানে জমা থাকে। কোনো এন্ট্রি আটকে গেলে সেটি মুছে বাকিগুলো সিঙ্ক করতে পারবেন।</div>' +
'<div style="max-height:46vh;overflow-y:auto;">' + rowsHtml + '</div>' +
'<button id="btn-sq-retry" class="btn btn-green" style="width:100%;margin-top:12px;">এখনই সার্ভারে সিঙ্ক করুন ✓</button>',
function(root) {
document.getElementById('btn-sq-retry').onclick = async function() {
var b = document.getElementById('btn-sq-retry');
b.disabled = true; b.textContent = 'সিঙ্ক হচ্ছে...';
var r = await FS.Sync.flushAndPull(sid, true);
b.disabled = false; b.textContent = 'এখনই সার্ভারে সিঙ্ক করুন ✓';
FS.App.updateSyncIndicator();
FS.App.renderCurrentTab();
if (r && r.ok) {
FS.UI.closeModal();
FS.UI.toast(r.pending > 0 ? (FS.toBn(r.pending) + 'টি এন্ট্রি এখনো বাকি আছে') : 'সব অফলাইন এন্ট্রি সফলভাবে সিঙ্ক হয়েছে ✓');
} else {
FS.UI.toast((r && r.error) || 'সিঙ্ক করা যায়নি, নেট সংযোগ দেখুন');
}
};
root.querySelectorAll('[data-sq-del]').forEach(function(btn) {
btn.onclick = function() {
var cid = btn.getAttribute('data-sq-del');
FS.UI.confirmModal('পেন্ডিং এন্ট্রি মুছুন', 'আপনি কি এই আটকে থাকা অফলাইন এন্ট্রিটি কিউ থেকে মুছে ফেলতে চান?', 'হ্যাঁ, মুছুন', function() {
var curQ = (FS.Store.getQueue(uid, sid) || []).filter(function(x) { return x.client_uuid !== cid; });
FS.Store.saveQueue(uid, sid, curQ);
FS.App.updateSyncIndicator();
FS.UI.toast('অফলাইন এন্ট্রি কিউ থেকে মোছা হয়েছে');
FS.App.openSyncQueueModal(sid);
}, true);
};
});
}
);
},
updateSyncIndicator: function() {
var syncBtn = document.getElementById('btn-sync-now');
if (!syncBtn) return;
var session = FS.Auth.getSession();
var uid = session && session.user ? session.user.user_id : '';
var p = (uid && FS.App.activeSomityId) ? FS.Sync.getPendingCount(uid, FS.App.activeSomityId) : 0;
syncBtn.style.color = p > 0 ? '#FA5238' : '';
syncBtn.title = p > 0 ? (FS.toBn(p) + 'টি অফলাইন এন্ট্রি পেন্ডিং — ট্যাপ করে সিঙ্ক/কিউ দেখুন') : 'সব ডেটা সিঙ্কড';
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
checkMandatoryPinChange: function() {
var session = FS.Auth ? FS.Auth.getSession() : null;
var existing = document.getElementById('fs-force-pin-overlay');
if (!session || !session.user || !session.must_change_pin) {
if (existing) existing.remove();
return false;
}
if (existing) return true;
if (!document.body || typeof document.createElement !== 'function') return true;
var div = document.createElement('div');
div.id = 'fs-force-pin-overlay';
div.className = 'applock-overlay';
div.innerHTML =
'<div class="neo-card applock-card" style="text-align:left;max-width:360px;">' +
'<div style="text-align:center;margin-bottom:10px;">' +
'<span class="badge badge-coral">নিরাপত্তা বাধ্যতামূলক</span>' +
'<h3 style="margin:8px 0 3px;">প্রথম লগইনে নতুন PIN সেট করুন</h3>' +
'<div class="muted" style="font-size:12px;">অ্যাডমিনের দেওয়া অস্থায়ী PIN বদলে আপনার নিজস্ব গোপন PIN সেট করুন।</div>' +
'</div>' +
'<label class="field-lbl">অস্থায়ী PIN (যেটা দিয়ে লগইন করলেন) *</label>' +
'<input id="fp-old" type="password" class="neo-input" placeholder="অস্থায়ী PIN দিন" />' +
'<label class="field-lbl">আপনার নতুন গোপন PIN (কমপক্ষে ৪ ডিজিট) *</label>' +
'<input id="fp-new" type="password" class="neo-input" placeholder="নতুন PIN দিন" />' +
'<label class="field-lbl">নতুন PIN পুনরায় দিন *</label>' +
'<input id="fp-confirm" type="password" class="neo-input" placeholder="একই নতুন PIN আবার দিন" />' +
'<label class="field-lbl">রিকভারি উত্তর (ভবিষ্যতে PIN ভুলে গেলে লাগবে — যেমন: জন্মস্থান)</label>' +
'<input id="fp-rec" class="neo-input" placeholder="যেমন: কুমিল্লা" />' +
'<div id="fp-err" style="color:var(--accent);font-size:12px;margin-top:6px;min-height:16px;"></div>' +
'<button id="btn-fp-save" class="btn btn-coral" style="width:100%;margin-top:8px;">নতুন PIN সেট করে প্রবেশ করুন ✓</button>' +
'<button id="btn-fp-logout" class="btn btn-sm" style="width:100%;margin-top:8px;">লগআউট</button>' +
'</div>';
document.body.appendChild(div);
var fpSaveBtn = document.getElementById('btn-fp-save');
if (fpSaveBtn) {
fpSaveBtn.onclick = async function() {
var oldP = document.getElementById('fp-old').value.trim();
var newP = document.getElementById('fp-new').value.trim();
var cfmP = document.getElementById('fp-confirm').value.trim();
var recA = document.getElementById('fp-rec').value.trim();
var errEl = document.getElementById('fp-err');
if (!oldP || newP.length < 4) { errEl.textContent = 'কমপক্ষে ৪ ডিজিটের নতুন PIN দিন'; return; }
if (newP === oldP) { errEl.textContent = 'নতুন PIN অবশ্যই অস্থায়ী PIN থেকে আলাদা হতে হবে'; return; }
if (newP !== cfmP) { errEl.textContent = 'দুই ঘরের নতুন PIN মেলেনি'; return; }
errEl.textContent = '';
fpSaveBtn.disabled = true; fpSaveBtn.textContent = 'আপডেট হচ্ছে...';
var res = await FS.Auth.changePin(oldP, newP, recA);
fpSaveBtn.disabled = false; fpSaveBtn.textContent = 'নতুন PIN সেট করে প্রবেশ করুন ✓';
if (!res.ok) { errEl.textContent = res.error || 'PIN পরিবর্তন ব্যর্থ'; return; }
var ov = document.getElementById('fs-force-pin-overlay');
if (ov) ov.remove();
FS.UI.toast('নতুন গোপন PIN সেট হয়েছে ✓');
FS.App.afterAuth();
};
}
var fpLogoutBtn = document.getElementById('btn-fp-logout');
if (fpLogoutBtn) {
fpLogoutBtn.onclick = async function() {
var ov = document.getElementById('fs-force-pin-overlay');
if (ov) ov.remove();
await FS.Auth.logout(true);
FS.App.activeSomityId = null;
FS.App.route();
};
}
return true;
},
_autoRouteIfEligible: function() {
var session = FS.Auth.getSession();
if (!session || !session.user) return false;
if (session.must_change_pin) {
FS.App.checkMandatoryPinChange();
return false;
}
if (FS.Auth.isAppAdmin()) {
FS.App.inAppAdmin = true;
FS.App.activeSomityId = null;
FS.App.route();
return true;
}
var list = Array.isArray(session.somities) ? session.somities : [];
if (list.length === 1 && list[0] && list[0].somity_id) {
FS.App.inAppAdmin = false;
FS.App.openSomity(list[0].somity_id);
return true;
}
return false;
},
backToLauncher: function() {
FS.App.stopChatPoll();
FS.App.activeSomityId = null;
FS.App.inAppAdmin = false;
FS.App.route();
},
afterAuth: function() {
FS.App.stopChatPoll();
FS.App.activeSomityId = null;
FS.App.inAppAdmin = false;
if (FS.App.checkMandatoryPinChange()) return;
if (FS.AppLock) FS.AppLock.checkAndShowIfNeeded(false);
if (FS.Updater) FS.Updater.checkAndEnforce();
if (!FS.App._autoRouteIfEligible()) {
FS.App.route();
}
if (FS.Sync && typeof FS.Sync.hydrateFreshLoginSomities === 'function') {
setTimeout(function() { FS.Sync.hydrateFreshLoginSomities(); }, 500);
}
if (FS.Store && !FS.Store.getGlobal('onboarding_seen_v1', false) && FS.Launcher && typeof FS.Launcher.openOnboardingGuideModal === 'function' && !FS.Auth.isAppAdmin()) {
setTimeout(function() {
if (!document.getElementById('fs-force-pin-overlay') && !document.getElementById('fs-applock-overlay') && !document.getElementById('fs-force-update-overlay')) {
FS.Launcher.openOnboardingGuideModal();
}
}, 450);
}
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
if (!vAuth || !vLn || !vWs) return;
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
FS.App.inAppAdmin = false;
FS.App.activeTab = initialTab || 'home';
if (typeof FS.setWorkspaceView === 'function') FS.setWorkspaceView('admin');
FS.App.lastKnownMsgCount = 0;
document.querySelectorAll('.bottom-nav .nav-item').forEach(function(b) {
b.classList.toggle('active', b.getAttribute('data-tab') === FS.App.activeTab);
});
FS.App.route();
var s0 = FS.Auth.getSession();
var cachedSt = (s0 && s0.user) ? FS.Store.getSomityState(s0.user.user_id, somityId) : null;
var hasWarmCache = !!(cachedSt && Number(cachedSt.last_sync_ts || 0) > 0 && Array.isArray(cachedSt.members) && cachedSt.members.length > 0);
await FS.App.refreshActive(!hasWarmCache, hasWarmCache);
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
if (!document.getElementById('hdr-somity-name')) return;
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
global.openFromAndroidNotification = function(somityId, tab, channel, peerUid) {
if (tab === 'app_admin' && FS.Auth && FS.Auth.isAppAdmin()) {
FS.App.openAppAdmin();
return;
}
if (tab === 'launcher') {
FS.App.backToLauncher();
return;
}
if (somityId) {
var targetTab = tab || 'chat';
if (targetTab === 'chat' && FS.Chat && typeof FS.Chat.prepareDeepLinkTarget === 'function') {
FS.Chat.prepareDeepLinkTarget(somityId, channel || '', peerUid || '');
}
FS.App.openSomity(somityId, targetTab);
}
};
var lastBackPressTs = 0;
FS.App.handleBackPress = function() {
if (document.getElementById('fs-force-update-overlay') || document.getElementById('fs-applock-overlay') || document.getElementById('fs-force-pin-overlay')) {
return 'blocked';
}
var modalRoot = document.getElementById('modal-root');
if (modalRoot && modalRoot.innerHTML && modalRoot.innerHTML.trim() !== '') {
FS.UI.closeModal();
return 'closed_modal';
}
if (FS.App.inAppAdmin) {
FS.App.exitAppAdmin();
return 'exit_app_admin';
}
if (FS.App.activeSomityId) {
if (FS.App.activeTab === 'chat' && FS.Chat && typeof FS.Chat.hasActiveSelection === 'function' && FS.Chat.hasActiveSelection()) {
FS.Chat.clearSelection();
return 'clear_chat_selection';
}
if (FS.App.activeTab === 'chat' && FS.Chat && typeof FS.Chat.isInDmRoom === 'function' && FS.Chat.isInDmRoom()) {
FS.Chat.exitDmRoom();
return 'exit_dm';
}
if (FS.App.activeTab !== 'home') {
FS.App.switchTab('home');
return 'to_home_tab';
}
FS.App.backToLauncher();
return 'to_launcher';
}
var now = Date.now();
if (now - lastBackPressTs < 2500) {
lastBackPressTs = 0;
if (global.FriendsBridge && typeof global.FriendsBridge.exitApp === 'function') {
global.FriendsBridge.exitApp();
}
return 'exit_app';
}
lastBackPressTs = now;
if (FS.UI && typeof FS.UI.toast === 'function') {
FS.UI.toast('আবার ব্যাক চাপলে অ্যাপ বন্ধ হবে');
}
return 'warn_exit';
};
global.onAndroidBackPress = function() {
return FS.App.handleBackPress();
};
document.addEventListener('DOMContentLoaded', FS.App.init);
})(window);
