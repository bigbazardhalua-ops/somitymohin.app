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
