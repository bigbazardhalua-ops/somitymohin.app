(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var unlockedThisSession = false;
  var bgTimestamp = 0;
  var guardBound = false;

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
