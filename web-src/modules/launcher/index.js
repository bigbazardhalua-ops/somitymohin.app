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

    // Full 3-Step Interactive Somity Creation Wizard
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
