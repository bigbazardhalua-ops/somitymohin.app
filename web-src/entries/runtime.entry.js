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
