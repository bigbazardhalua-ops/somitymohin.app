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

      // Build delegated responsibilities summary for Tier 3 Staff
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
