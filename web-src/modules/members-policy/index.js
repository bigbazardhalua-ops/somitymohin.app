(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var activeSub = 'members';
  var statusFilter = 'active';
  var searchQuery = '';

  function computeMemberBalance(state, memberId) {
    var bal = 0;
    (state.ledger || []).forEach(function(t) {
      if (t.member_id !== memberId || String(t.is_voided) === 'yes') return;
      var amt = Number(t.amount || 0);
      if (t.type === 'deposit' || t.type === 'installment' || t.type === 'onetime_capital' || t.type === 'dividend') bal += amt;
      else if (t.type === 'withdraw') bal -= amt;
    });
    return bal;
  }

  function parseNominee(raw) {
    try { return JSON.parse(raw || '{}') || {}; } catch (e) { return {}; }
  }

  function avatarHtml(m) {
    if (m.photo_url) {
      return '<img class="member-avatar" src="' + FS.esc(m.photo_url) + '" alt="" />';
    }
    var ch = String(m.name || '?').trim().slice(0, 1);
    return '<div class="member-avatar">' + FS.esc(ch) + '</div>';
  }

  FS.MembersPolicy = {
    openDigitalPassbook: function(state, memberId) { openDigitalPassbook(state, memberId); },
    openSelfProfileModal: function(state, memberId) { openSelfProfileModal(state, memberId); },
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

      if (activeSub === 'hub' && !isHubUser) activeSub = 'members';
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
      else if (activeSub === 'policy') renderPolicy(slot, state, canPolicy);
      else if (activeSub === 'backup' && canBackup) {
        if (FS.Reports && typeof FS.Reports.renderBackupPanel === 'function') {
          FS.Reports.renderBackupPanel(slot, state);
        }
      } else {
        renderSettings(slot, state);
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

    // Pending Join Requests (Owner / Admin)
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

    // Search + Filter Chips
    html +=
      '<input id="mem-search" class="neo-input" value="' + FS.esc(searchQuery) + '" placeholder="নাম, মোবাইল নম্বর বা এরিয়া দিয়ে খুঁজুন..." style="margin-bottom:10px;" />' +
      '<div class="chip-bar">' +
        '<button class="chip-btn ' + (statusFilter === 'active' ? 'active' : '') + '" data-mf="active">সক্রিয় (' + FS.toBn(activeCount) + ')</button>' +
        '<button class="chip-btn ' + (statusFilter === 'offline' ? 'active' : '') + '" data-mf="offline">অফলাইন সদস্য (' + FS.toBn(offlineCount) + ')</button>' +
        '<button class="chip-btn ' + (statusFilter === 'left' ? 'active' : '') + '" data-mf="left">বিদায়ী/স্থগিত (' + FS.toBn(leftCount) + ')</button>' +
        '<button class="chip-btn ' + (statusFilter === 'all' ? 'active' : '') + '" data-mf="all">সব (' + FS.toBn(allMembers.length) + ')</button>' +
      '</div>' +
      '<div id="mem-list-box"></div>';

    slot.innerHTML = html;

    function drawList() {
      var ql = searchQuery.toLowerCase();
      var filtered = allMembers.filter(function(m) {
        if (statusFilter === 'active' && m.status !== 'active') return false;
        if (statusFilter === 'offline' && (m.status !== 'active' || !!m.user_id)) return false;
        if (statusFilter === 'left' && m.status === 'active') return false;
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

      listBox.innerHTML = filtered.map(function(m) {
        var isMe = !!(myUidNow && m.user_id === myUidNow);
        var canSeePrivate = canInspectAll || isMe;
        var bal = canSeePrivate ? computeMemberBalance(state, m.member_id) : 0;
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
      }).join('');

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
        b.onclick = function() { openSelfProfileModal(state, b.getAttribute('data-self-prof')); };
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
      drawList();
    };
    slot.querySelectorAll('[data-mf]').forEach(function(btn) {
      btn.onclick = function() {
        statusFilter = btn.getAttribute('data-mf');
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
          var res = await FS.Api.call('member_add_shadow', {
            somity_id: FS.App.activeSomityId,
            name: document.getElementById('am-name').value.trim(),
            phone: document.getElementById('am-phone').value.trim(),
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
          FS.UI.toast(res.auto_linked ? 'সদস্য যুক্ত ও অ্যাপ অ্যাকাউন্ট অটো-লিংক হয়েছে!' : 'অফলাইন সদস্য যুক্ত হয়েছে (লগইনে অটো-লিংক হবে)');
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
    var mods = Object.assign({ tan_somity: false, dps_fdr: false, officer_mode: false, office_finance: true, investments_land: true }, st.modules || {});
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
        ['investments_land', 'মাল্টি-ব্যাংক, বিনিয়োগ ও জমি মডিউল']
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
})(window);
