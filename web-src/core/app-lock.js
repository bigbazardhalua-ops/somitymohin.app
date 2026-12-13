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
