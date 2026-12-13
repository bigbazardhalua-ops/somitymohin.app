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
