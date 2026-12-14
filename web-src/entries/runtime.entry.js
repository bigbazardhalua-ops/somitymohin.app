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

      // Hydrate heavy IndexedDB snapshots asynchronously in background (0ms startup block!)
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
      // 1. App Super Admin -> auto-open App Control Center directly
      if (FS.Auth.isAppAdmin()) {
        FS.App.inAppAdmin = true;
        FS.App.activeSomityId = null;
        FS.App.route();
        return true;
      }
      // 2. User with exactly 1 Somity -> auto-open that Somity directly (zero extra Launcher tap)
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
    // 1. Respect mandatory Force-Update or App-Lock overlays (never bypass via Back)
    if (document.getElementById('fs-force-update-overlay') || document.getElementById('fs-applock-overlay') || document.getElementById('fs-force-pin-overlay')) {
      return 'blocked';
    }
    // 2. Close any open modal dialog first
    var modalRoot = document.getElementById('modal-root');
    if (modalRoot && modalRoot.innerHTML && modalRoot.innerHTML.trim() !== '') {
      FS.UI.closeModal();
      return 'closed_modal';
    }
    // 3. Inside App Admin Control Center -> return to Launcher
    if (FS.App.inAppAdmin) {
      FS.App.exitAppAdmin();
      return 'exit_app_admin';
    }
    // 4. Inside a Somity workspace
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
    // 5. On Launcher or Auth screen -> require double-back within 2.5 seconds to exit app!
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
