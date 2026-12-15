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

      // 0ms Instant Cache-First Paint!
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
