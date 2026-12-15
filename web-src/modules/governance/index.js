(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var subView = 'meetings'; // 'meetings' | 'shares' | 'fine' | 'committee' | 'fiscal'

  FS.Governance = {
    setSubView: function(v) { subView = v || 'meetings'; },

    render: function(slot, state) {
      var isAdmin = ['owner', 'admin'].indexOf(state.role) !== -1;
      var isOwner = state.role === 'owner';
      var recs = state.governance || [];

      var pendMc = recs.filter(function(r) { return r.kind === 'maker_checker' && r.status === 'pending'; }).length;
      slot.innerHTML =
        '<div class="chip-bar">' +
          '<button class="chip-btn ' + (subView === 'mc' ? 'active' : '') + '" data-gv="mc">অনুমোদন' + (pendMc > 0 ? (' (' + FS.toBn(pendMc) + ')') : '') + '</button>' +
          '<button class="chip-btn ' + (subView === 'meetings' ? 'active' : '') + '" data-gv="meetings">সভা ও AGM</button>' +
          '<button class="chip-btn ' + (subView === 'shares' ? 'active' : '') + '" data-gv="shares">শেয়ার হস্তান্তর</button>' +
          '<button class="chip-btn ' + (subView === 'fine' ? 'active' : '') + '" data-gv="fine">জরিমানা ও মওকুফ</button>' +
          '<button class="chip-btn ' + (subView === 'committee' ? 'active' : '') + '" data-gv="committee">কমিটি ও পদবি</button>' +
          '<button class="chip-btn ' + (subView === 'fiscal' ? 'active' : '') + '" data-gv="fiscal">অর্থবছর ও NOC</button>' +
        '</div>' +
        '<div id="gov-body"></div>';

      slot.querySelectorAll('[data-gv]').forEach(function(b) {
        b.onclick = function() {
          subView = b.getAttribute('data-gv');
          FS.Governance.render(slot, state);
        };
      });

      var body = document.getElementById('gov-body');
      if (subView === 'mc' && FS._TrustVault) FS._TrustVault.renderMakerCheckerQueue(body, state);
      else if (subView === 'meetings') renderMeetings(body, state, recs, isAdmin);
      else if (subView === 'shares') renderShareTransfers(body, state, recs, isAdmin);
      else if (subView === 'fine') renderFinePolicyWaivers(body, state, recs, isAdmin);
      else if (subView === 'committee') renderCommittee(body, state, isAdmin);
      else renderFiscalAndNoc(body, state, recs, isOwner);
    },

    /* ==================== EXIT SETTLEMENT CALCULATOR & DIGITAL NOC ==================== */
    openExitSettlementModal: function(state, memberId) {
      var m = (state.members || []).find(function(x) { return x.member_id === memberId; });
      if (!m) return;
      if (m.role === 'owner') return FS.UI.toast('প্রতিষ্ঠাতা (Owner) বিদায় নেওয়ার আগে Owner হস্তান্তর করুন');

      var calc = FS.LedgerCalc.compute(state);
      var principal = Math.round(calc.memberPrincipal[memberId] || 0);
      var dividend = Math.round(calc.memberDividend[memberId] || 0);
      var loanDue = 0;
      (state.loans || []).forEach(function(ln) {
        if (ln.status !== 'active' || ln.member_id !== memberId) return;
        var lm = {}; try { lm = JSON.parse(ln.meta_json || '{}'); } catch (e) {}
        if (lm.direction === 'taken') return;
        var tot = Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100);
        loanDue += Math.max(0, Math.round(tot - Number(ln.paid_amount || 0)));
      });

      FS.UI.openModal('সদস্য বিদায় ও ফাইনাল সেটেলমেন্ট — ' + m.name,
        '<div class="neo-inset" style="margin-bottom:10px;font-size:13px;">' +
          '<div class="row-between"><span>মূল সঞ্চয় (Principal):</span><strong>' + FS.taka(principal) + '</strong></div>' +
          '<div class="row-between" style="margin-top:4px;"><span>অর্জিত লভ্যাংশ (Dividend):</span><strong style="color:var(--accent-green);">+' + FS.taka(dividend) + '</strong></div>' +
          '<div class="row-between" style="margin-top:4px;"><span>চলমান ঋণ বকেয়া:</span><strong style="color:var(--accent);">-' + FS.taka(loanDue) + '</strong></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">বকেয়া ঋণ কর্তন (৳)</label><input id="ex-loan" type="number" class="neo-input" value="' + loanDue + '" /></div>' +
          '<div><label class="field-lbl">জরিমানা / অন্যান্য কর্তন (৳)</label><input id="ex-fine" type="number" class="neo-input" value="0" /></div>' +
        '</div>' +
        '<div id="ex-net-box" class="pay-sim-box" style="font-size:14px;font-weight:700;"></div>' +
        '<label class="field-lbl">পরিশোধের মাধ্যম</label>' +
        '<select id="ex-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select>' +
        '<label class="field-lbl">মন্তব্য / রেজোলিউশন নং</label><input id="ex-note" class="neo-input" placeholder="যেমন: সদস্যের আবেদনের প্রেক্ষিতে চূড়ান্ত নিষ্পত্তি" />' +
        '<button id="btn-ex-run" class="btn btn-coral" style="width:100%;margin-top:14px;">চূড়ান্ত নিষ্পত্তি সম্পন্ন ও NOC তৈরি করুন</button>',
        function() {
          function updNet() {
            var ld = Math.max(0, Number(document.getElementById('ex-loan').value || 0));
            var fd = Math.max(0, Number(document.getElementById('ex-fine').value || 0));
            var net = Math.max(0, principal + dividend - ld - fd);
            document.getElementById('ex-net-box').textContent = 'চূড়ান্ত প্রদেয় নিট পাওনা: ' + FS.taka(net);
          }
          document.getElementById('ex-loan').oninput = updNet;
          document.getElementById('ex-fine').oninput = updNet;
          updNet();

          document.getElementById('btn-ex-run').onclick = async function() {
            var r = await FS.Api.call('exit_settlement_execute', {
              somity_id: FS.App.activeSomityId, member_id: memberId,
              principal: principal, dividend: dividend,
              loan_deduct: Number(document.getElementById('ex-loan').value || 0),
              fine_deduct: Number(document.getElementById('ex-fine').value || 0),
              account_type: document.getElementById('ex-acc').value,
              note: document.getElementById('ex-note').value.trim()
            });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok && r.noc) {
              FS.UI.closeModal();
              FS.App.refreshActive(true);
              FS.Governance.openNocCertificateModal(state, r.noc);
            }
          };
        }
      );
    },

    openNocCertificateModal: function(state, noc) {
      var st = state.settings || {};
      var comm = Array.isArray(st.committee) ? st.committee : [];
      var pres = comm.find(function(x) { return String(x.role_title || '').indexOf('সভাপতি') !== -1; });

      FS.UI.openModal('ডিজিটাল বিদায় ছাড়পত্র (NOC) — ' + noc.noc_no,
        '<div style="text-align:center;"><canvas id="noc-canvas" class="noc-canvas" width="560" height="620"></canvas></div>' +
        '<button id="btn-noc-dl" class="btn btn-coral" style="width:100%;margin-top:12px;">' + FSIcons.svg('download', 15) + ' NOC সনদ (PNG) সেভ / শেয়ার করুন</button>',
        async function() {
          var c = document.getElementById('noc-canvas');
          var ctx = c.getContext('2d');
          ctx.fillStyle = '#F8FAFC'; ctx.fillRect(0, 0, 560, 620);
          ctx.strokeStyle = '#0F5132'; ctx.lineWidth = 6; ctx.strokeRect(16, 16, 528, 588);
          ctx.strokeStyle = '#D97706'; ctx.lineWidth = 2; ctx.strokeRect(24, 24, 512, 572);

          var logo = await FS.UI.loadImage(st.icon_data_url || './icon-192.png');
          if (logo) ctx.drawImage(logo, 42, 40, 52, 52);

          ctx.fillStyle = '#0F5132'; ctx.font = 'bold 23px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(st.name || 'ফ্রেন্ডস সমবায় সমিতি', 285, 68);
          ctx.fillStyle = '#B45309'; ctx.font = 'bold 17px sans-serif';
          ctx.fillText('চূড়ান্ত হিসাব নিষ্পত্তি ও ছাড়পত্র (NOC)', 285, 98);
          ctx.fillStyle = '#64748B'; ctx.font = '13px sans-serif';
          ctx.fillText('নং: ' + noc.noc_no + '  •  তারিখ: ' + FS.formatDateBn(noc.settled_at), 285, 122);

          ctx.textAlign = 'left'; ctx.fillStyle = '#0F172A'; ctx.font = '16px sans-serif';
          var rows = [
            ['বিদায়ী সদস্য:', noc.member_name + ' (#' + noc.member_no + ')'],
            ['মূল জমাকৃত সঞ্চয়:', FS.taka(noc.principal)],
            ['অর্জিত লভ্যাংশ:', '+ ' + FS.taka(noc.dividend)],
            ['ঋণ বকেয়া কর্তন:', '- ' + FS.taka(noc.loan_deduct)],
            ['জরিমানা / অন্যান্য কর্তন:', '- ' + FS.taka(noc.fine_deduct)],
            ['পরিশোধের মাধ্যম:', FS.WALLET_LABELS[noc.account_type] || noc.account_type]
          ];
          var y = 175;
          rows.forEach(function(r) {
            ctx.fillStyle = '#475569'; ctx.fillText(r[0], 48, y);
            ctx.fillStyle = '#0F172A'; ctx.fillText(r[1], 265, y);
            y += 38;
          });

          ctx.fillStyle = '#DCFCE7'; ctx.fillRect(46, 408, 468, 56);
          ctx.strokeStyle = '#10B981'; ctx.lineWidth = 2; ctx.strokeRect(46, 408, 468, 56);
          ctx.fillStyle = '#059669'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('চূড়ান্ত পরিশোধিত: ' + FS.taka(noc.net_payable), 280, 444);

          ctx.fillStyle = '#334155'; ctx.font = '13px sans-serif';
          ctx.fillText('উভয় পক্ষের আর কোনো পাওনা বা দেনা অবশিষ্ট রইল না।', 280, 492);

          var seal = await FS.UI.loadImage(st.seal_data_url);
          if (seal) ctx.drawImage(seal, 56, 508, 72, 72);
          var sig = await FS.UI.loadImage(st.signature_data_url);
          if (sig) ctx.drawImage(sig, 375, 512, 124, 44);
          ctx.textAlign = 'right'; ctx.fillStyle = '#475569'; ctx.font = '12.5px sans-serif';
          ctx.fillText((pres ? (pres.role_title + ': ' + pres.name) : ('অনুমোদিত: ' + (noc.settled_by || 'এডমিন'))), 510, 578);

          document.getElementById('btn-noc-dl').onclick = function() {
            var dataUrl = c.toDataURL('image/png');
            var fname = noc.noc_no + '.png';
            if (global.FriendsBridge && typeof global.FriendsBridge.shareReceiptPng === 'function') global.FriendsBridge.shareReceiptPng(dataUrl, fname);
            else { var a = document.createElement('a'); a.href = dataUrl; a.download = fname; a.click(); }
            FS.UI.toast('ডিজিটাল NOC প্রস্তুত ✓');
          };
        }
      );
    }
  };

  function renderMeetings(body, state, recs, isAdmin) {
    var list = recs.filter(function(r) { return r.kind === 'meeting'; }).slice().reverse();
    body.innerHTML =
      '<div class="row-between" style="margin-bottom:10px;">' +
        '<strong>সভা, শিডিউল ও RSVP (' + FS.toBn(list.length) + ')</strong>' +
        '<div class="row-gap" style="gap:6px;">' +
          '<button id="btn-agm-book" class="btn btn-sm btn-gold">AGM বই PDF</button>' +
          (isAdmin ? '<button id="btn-add-meet" class="btn btn-sm btn-coral">+ নতুন সভা</button>' : '') +
        '</div>' +
      '</div>' +
      (list.length === 0
        ? '<div class="glass-card muted-center">এখনো কোনো সভা বা AGM শিডিউল সংরক্ষণ করা হয়নি।</div>'
        : list.map(function(r) {
            var m = FS.safeJson(r.meta_json, {});
            var rs = FS._DayTools ? FS._DayTools.summarizeRsvps(m) : { yesList: [], noList: [] };
            var qCnt = Array.isArray(m.questions) ? m.questions.length : 0;
            var bCls = r.status === 'অনুমোদিত' ? 'badge-green' : (r.status === 'প্রত্যাখ্যাত' ? 'badge-coral' : 'badge-blue');
            return '<div class="neo-card">' +
              '<div class="row-between"><strong>' + FS.esc(r.title) + '</strong><span class="badge ' + bCls + '">' + FS.esc(r.status) + '</span></div>' +
              '<div class="muted" style="margin-top:3px;">তারিখ: ' + FS.esc(r.record_date) + (m.meet_time ? (' • ' + FS.esc(m.meet_time)) : '') + (m.venue ? (' • ' + FS.esc(m.venue)) : '') + '</div>' +
              '<div class="muted" style="margin-top:2px;">উপস্থিতি: ' + FS.toBn(m.attendance || 0) + ' জন • RSVP (✓' + FS.toBn(rs.yesList.length) + ' / ✕' + FS.toBn(rs.noList.length) + ') • প্রশ্ন: ' + FS.toBn(qCnt) + 'টি</div>' +
              (m.agenda ? '<div class="neo-inset" style="margin-top:7px;font-size:12px;"><strong>আলোচ্য বিষয়:</strong> ' + FS.esc(m.agenda) + '</div>' : '') +
              (m.decision ? '<div class="neo-inset" style="margin-top:7px;white-space:pre-wrap;font-size:12.5px;">' + FS.esc(m.decision) + '</div>' : '') +
              '<div style="text-align:right;margin-top:8px;"><button class="btn btn-sm btn-blue" data-mt-det="' + FS.esc(r.gov_id) + '">উপস্থিতি, কারণ ও প্রশ্ন (' + FS.toBn(qCnt) + ')</button></div>' +
            '</div>';
          }).join('')
      );

    if (document.getElementById('btn-agm-book') && FS.Reports && typeof FS.Reports.openAgmReportBookModal === 'function') {
      document.getElementById('btn-agm-book').onclick = function() { FS.Reports.openAgmReportBookModal(state); };
    }
    body.querySelectorAll('[data-mt-det]').forEach(function(btn) {
      btn.onclick = function() {
        var rec = list.find(function(x) { return x.gov_id === btn.getAttribute('data-mt-det'); });
        if (rec && FS._DayTools) FS._DayTools.openMeetingDetailsModal(state, rec, isAdmin);
      };
    });

    if (document.getElementById('btn-add-meet')) {
      document.getElementById('btn-add-meet').onclick = function() {
        FS.UI.openModal('নতুন সভা শিডিউল / রেজোলিউশন',
          '<div class="grid-2">' +
            '<div><label class="field-lbl">সভা নম্বর</label><input id="mt-no" class="neo-input" value="AGM-' + FS.toBn(list.length + 1) + '" /></div>' +
            '<div><label class="field-lbl">তারিখ</label><input id="mt-date" type="date" class="neo-input" value="' + new Date().toISOString().slice(0, 10) + '" /></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">সময় (ঐচ্ছিক)</label><input id="mt-time" class="neo-input" placeholder="যেমন: রাত ৮:০০" /></div>' +
            '<div><label class="field-lbl">স্থান / মাধ্যম</label><input id="mt-venue" class="neo-input" placeholder="যেমন: সমিতি অফিস / অনলাইন" /></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">সভার ধরন</label><select id="mt-type" class="neo-select"><option>মাসিক</option><option>জরুরি</option><option>বার্ষিক সাধারণ সভা (AGM)</option></select></div>' +
            '<div><label class="field-lbl">অবস্থা</label><select id="mt-st" class="neo-select"><option value="আসন্ন">আসন্ন (RSVP চালু)</option><option value="অনুমোদিত">অনুমোদিত (সম্পন্ন)</option><option value="খসড়া">খসড়া</option><option value="প্রত্যাখ্যাত">প্রত্যাখ্যাত</option></select></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">উপস্থিত সদস্য (সম্পন্ন হলে)</label><input id="mt-att" type="number" class="neo-input" value="' + (state.members || []).filter(function(x) { return x.status === 'active'; }).length + '" /></div>' +
            '<div><label class="field-lbl">প্রস্তাবক ও সমর্থক</label><input id="mt-prop" class="neo-input" placeholder="নাম লিখুন" /></div>' +
          '</div>' +
          '<label class="field-lbl">আলোচ্য বিষয় (Agenda)</label><input id="mt-agenda" class="neo-input" placeholder="যেমন: নতুন বিনিয়োগ ও বার্ষিক হিসাব অনুমোদন" />' +
          '<label class="field-lbl">গৃহীত সিদ্ধান্তসমূহ (সম্পন্ন হলে আবশ্যক)</label><textarea id="mt-dec" class="neo-textarea" rows="3" placeholder="১. ...&#10;২. ..."></textarea>' +
          '<button id="btn-mt-save" class="btn btn-coral" style="width:100%;margin-top:14px;">সভা সংরক্ষণ / প্রকাশ করুন ✓</button>',
          function() {
            document.getElementById('btn-mt-save').onclick = async function() {
              var r = await FS.Api.call('meeting_save', {
                somity_id: FS.App.activeSomityId,
                meet_no: document.getElementById('mt-no').value.trim(),
                meet_date: document.getElementById('mt-date').value,
                meet_time: document.getElementById('mt-time').value.trim(),
                venue: document.getElementById('mt-venue').value.trim(),
                meet_type: document.getElementById('mt-type').value,
                attendance: Number(document.getElementById('mt-att').value || 0),
                proposer: document.getElementById('mt-prop').value.trim(),
                status: document.getElementById('mt-st').value,
                agenda: document.getElementById('mt-agenda').value.trim(),
                decision: document.getElementById('mt-dec').value.trim()
              });
              FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            };
          }
        );
      };
    }
  }

  function renderShareTransfers(body, state, recs, isAdmin) {
    var list = recs.filter(function(r) { return r.kind === 'share_transfer'; }).slice().reverse();
    body.innerHTML =
      '<div class="row-between" style="margin-bottom:10px;">' +
        '<strong>শেয়ার হস্তান্তর রেজিস্টার (' + FS.toBn(list.length) + ')</strong>' +
        (isAdmin ? '<button id="btn-add-sht" class="btn btn-sm btn-gold">+ শেয়ার হস্তান্তর</button>' : '') +
      '</div>' +
      (list.length === 0
        ? '<div class="glass-card muted-center">কোনো শেয়ার হস্তান্তর রেকর্ড নেই। ("সম্পন্ন" স্ট্যাটাস দিলেই মূল শেয়ার আপডেট হবে।)</div>'
        : list.map(function(r) {
            var m = FS.safeJson(r.meta_json, {});
            return '<div class="neo-card">' +
              '<div class="row-between"><strong>' + FS.esc(r.title) + '</strong><span class="badge ' + (r.status === 'সম্পন্ন' ? 'badge-green' : 'badge-blue') + '">' + FS.esc(r.status) + '</span></div>' +
              '<div class="muted" style="margin-top:4px;">শেয়ার: <strong>' + FS.toBn(m.share_qty || 0) + '</strong> • মোট মূল্য: ' + FS.taka(m.total_value || 0) + ' • তারিখ: ' + FS.esc(r.record_date) + '</div>' +
              (m.note ? '<div class="muted">রেজোলিউশন/নোট: ' + FS.esc(r.ref_no) + ' • ' + FS.esc(m.note) + '</div>' : '') +
            '</div>';
          }).join('')
      );

    if (document.getElementById('btn-add-sht')) {
      document.getElementById('btn-add-sht').onclick = function() {
        var act = (state.members || []).filter(function(x) { return x.status === 'active'; });
        var mOpts = act.map(function(x) { return '<option value="' + FS.esc(x.member_id) + '">' + FS.esc(x.name) + ' (শেয়ার: ' + FS.toBn(x.shares || 1) + ')</option>'; }).join('');
        FS.UI.openModal('শেয়ার হস্তান্তর এন্ট্রি',
          '<label class="field-lbl">দাতা সদস্য *</label><select id="st-from" class="neo-select">' + mOpts + '</select>' +
          '<label class="field-lbl">গ্রহীতা সদস্য</label><select id="st-to" class="neo-select"><option value="">-- বহিরাগত / বাইরে হস্তান্তর --</option>' + mOpts + '</select>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">শেয়ার সংখ্যা (পূর্ণ/দশমিক)</label><input id="st-qty" type="number" step="0.01" class="neo-input" value="1" /></div>' +
            '<div><label class="field-lbl">প্রতি শেয়ার মূল্য (৳)</label><input id="st-val" type="number" class="neo-input" value="' + ((state.settings || {}).share_unit_value || 100000) + '" /></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">অবস্থা</label><select id="st-status" class="neo-select"><option>খসড়া</option><option>অনুমোদিত</option><option>সম্পন্ন</option><option>বাতিল</option></select></div>' +
            '<div><label class="field-lbl">রেজোলিউশন নং</label><input id="st-res" class="neo-input" placeholder="AGM-01" /></div>' +
          '</div>' +
          '<div class="muted" style="margin-top:6px;">সুরক্ষা: কেবল "সম্পন্ন" নির্বাচন করলেই দাতা ও গ্রহীতার মূল শেয়ার সংখ্যা স্বয়ংক্রিয়ভাবে পরিবর্তিত হবে।</div>' +
          '<button id="btn-sht-save" class="btn btn-coral" style="width:100%;margin-top:14px;">হস্তান্তর সংরক্ষণ করুন</button>',
          function() {
            document.getElementById('btn-sht-save').onclick = async function() {
              var r = await FS.Api.call('share_transfer_save', {
                somity_id: FS.App.activeSomityId,
                from_member_id: document.getElementById('st-from').value,
                to_member_id: document.getElementById('st-to').value,
                share_qty: Number(document.getElementById('st-qty').value || 0),
                share_value: Number(document.getElementById('st-val').value || 0),
                status: document.getElementById('st-status').value,
                resolution_no: document.getElementById('st-res').value.trim(),
                transfer_date: new Date().toISOString().slice(0, 10)
              });
              FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            };
          }
        );
      };
    }
  }

  function renderFinePolicyWaivers(body, state, recs, isAdmin) {
    var st = state.settings || {};
    var fp = Object.assign({ enabled: Number(st.late_fine || 0) > 0, type: 'fixed', amount: Number(st.late_fine || 50), deadline_day: Number(st.due_day || 10) }, st.fine_policy || {});
    var waivers = recs.filter(function(r) { return r.kind === 'fine_waiver'; }).slice().reverse();
    var act = (state.members || []).filter(function(x) { return x.status === 'active'; });

    body.innerHTML =
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">বিলম্ব জরিমানা নীতি</h3>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">জরিমানা চালু?</label><select id="fp-en" class="neo-select"><option value="yes" ' + (fp.enabled ? 'selected' : '') + '>চালু</option><option value="no" ' + (!fp.enabled ? 'selected' : '') + '>বন্ধ</option></select></div>' +
          '<div><label class="field-lbl">ধরন</label><select id="fp-type" class="neo-select"><option value="fixed" ' + (fp.type !== 'daily' ? 'selected' : '') + '>এককালীন নির্দিষ্ট</option><option value="daily" ' + (fp.type === 'daily' ? 'selected' : '') + '>প্রতিদিন (Daily)</option></select></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">জরিমানার পরিমাণ (৳)</label><input id="fp-amt" type="number" class="neo-input" value="' + fp.amount + '" /></div>' +
          '<div><label class="field-lbl">শেষ জমার দিন (১–২৮)</label><input id="fp-day" type="number" class="neo-input" value="' + fp.deadline_day + '" /></div>' +
        '</div>' +
        (isAdmin ? '<button id="btn-fp-save" class="btn btn-coral" style="width:100%;margin-top:12px;">জরিমানা নীতি সেভ করুন</button>' : '') +
      '</div>' +
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:8px;"><strong>সদস্যভিত্তিক জরিমানা মওকুফ (Waiver)</strong>' +
          (isAdmin ? '<button id="btn-add-fw" class="btn btn-sm btn-gold">+ মওকুফ</button>' : '') +
        '</div>' +
        (waivers.length === 0
          ? '<div class="muted-center">কোনো জরিমানা মওকুফ রেকর্ড নেই।</div>'
          : waivers.map(function(w) {
              var m = {}; try { m = JSON.parse(w.meta_json || '{}'); } catch (e) {}
              return '<div class="neo-inset row-between" style="margin-bottom:6px;font-size:12.5px;">' +
                '<div><strong>' + FS.esc(m.member_name || w.title) + '</strong> • ' + FS.toBn(m.period || w.ref_no) +
                '<div class="muted">কারণ: ' + FS.esc(m.reason || '') + '</div></div>' +
                '<span class="badge badge-green">মওকুফ ✓</span>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    if (document.getElementById('btn-fp-save')) {
      document.getElementById('btn-fp-save').onclick = async function() {
        var r = await FS.Api.call('committee_save', {
          somity_id: FS.App.activeSomityId,
          committee: st.committee || [],
          fine_policy: {
            enabled: document.getElementById('fp-en').value === 'yes',
            type: document.getElementById('fp-type').value,
            amount: Math.max(0, Number(document.getElementById('fp-amt').value || 0)),
            deadline_day: Math.max(1, Math.min(28, Number(document.getElementById('fp-day').value || 10)))
          }
        });
        FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
        if (r.ok) FS.App.refreshActive(true);
      };
    }
    if (document.getElementById('btn-add-fw')) {
      document.getElementById('btn-add-fw').onclick = function() {
        FS.UI.openModal('জরিমানা মওকুফ (Waiver) রেকর্ড',
          '<label class="field-lbl">সদস্য</label><select id="fw-mem" class="neo-select">' +
            act.map(function(x) { return '<option value="' + FS.esc(x.member_id) + '">' + FS.esc(x.name) + '</option>'; }).join('') +
          '</select>' +
          '<label class="field-lbl">মাস</label><input id="fw-per" type="month" class="neo-input" value="' + FS.curPeriod() + '" />' +
          '<label class="field-lbl">মওকুফের কারণ *</label><input id="fw-rsn" class="neo-input" placeholder="যেমন: অসুস্থতা / জরুরি পারিবারিক কারণ" />' +
          '<button id="btn-fw-save" class="btn btn-green" style="width:100%;margin-top:14px;">মওকুফ সংরক্ষণ করুন</button>',
          function() {
            document.getElementById('btn-fw-save').onclick = async function() {
              var mid = document.getElementById('fw-mem').value;
              var mem = act.find(function(x) { return x.member_id === mid; });
              var r = await FS.Api.call('fine_waiver_add', {
                somity_id: FS.App.activeSomityId, member_id: mid, member_name: mem ? mem.name : mid,
                period: document.getElementById('fw-per').value,
                reason: document.getElementById('fw-rsn').value.trim()
              });
              FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            };
          }
        );
      };
    }
  }

  function renderCommittee(body, state, isAdmin) {
    var comm = Array.isArray((state.settings || {}).committee) ? state.settings.committee : [];
    var act = (state.members || []).filter(function(x) { return x.status === 'active'; });

    body.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:10px;">' +
          '<div><strong>কার্যনির্বাহী কমিটি ও মেয়াদ</strong><div class="muted">পদবিসহ নাম রসিদ ও NOC-তে স্বয়ংক্রিয় বসবে</div></div>' +
          (isAdmin ? '<button id="btn-add-comm" class="btn btn-sm btn-coral">+ পদবি যোগ</button>' : '') +
        '</div>' +
        (comm.length === 0
          ? '<div class="muted-center">এখনো কমিটির পদবি নির্ধারণ করা হয়নি।</div>'
          : comm.map(function(c, idx) {
              return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
                '<div><span class="badge badge-blue">' + FS.esc(c.role_title) + '</span> <strong style="margin-left:4px;">' + FS.esc(c.name) + '</strong>' +
                (c.term_end ? '<div class="muted" style="margin-top:3px;">মেয়াদ শেষ: ' + FS.esc(c.term_end) + '</div>' : '') + '</div>' +
                (isAdmin ? '<button class="btn btn-sm btn-danger" data-del-comm="' + idx + '">মুছুন</button>' : '') +
              '</div>';
            }).join('')
        ) +
      '</div>';

    if (document.getElementById('btn-add-comm')) {
      document.getElementById('btn-add-comm').onclick = function() {
        FS.UI.openModal('কমিটি পদবি যুক্ত করুন',
          '<label class="field-lbl">পদবি</label><select id="cm-role" class="neo-select"><option>সভাপতি</option><option>সহ-সভাপতি</option><option>সাধারণ সম্পাদক</option><option>কোষাধ্যক্ষ</option><option>সাংগঠনিক সম্পাদক</option><option>কার্যনির্বাহী সদস্য</option></select>' +
          '<label class="field-lbl">সদস্য</label><select id="cm-mem" class="neo-select">' +
            act.map(function(x) { return '<option value="' + FS.esc(x.member_id) + '">' + FS.esc(x.name) + '</option>'; }).join('') +
          '</select>' +
          '<label class="field-lbl">কমিটির মেয়াদ শেষ (তারিখ)</label><input id="cm-end" type="date" class="neo-input" />' +
          '<button id="btn-cm-save" class="btn btn-coral" style="width:100%;margin-top:14px;">সেভ করুন</button>',
          function() {
            document.getElementById('btn-cm-save').onclick = async function() {
              var mid = document.getElementById('cm-mem').value;
              var mem = act.find(function(x) { return x.member_id === mid; });
              var next = comm.slice();
              next.push({ role_title: document.getElementById('cm-role').value, member_id: mid, name: mem ? mem.name : '', term_end: document.getElementById('cm-end').value });
              var r = await FS.Api.call('committee_save', { somity_id: FS.App.activeSomityId, committee: next });
              FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            };
          }
        );
      };
    }
    body.querySelectorAll('[data-del-comm]').forEach(function(b) {
      b.onclick = async function() {
        var idx = Number(b.getAttribute('data-del-comm'));
        var next = comm.filter(function(_, i) { return i !== idx; });
        var r = await FS.Api.call('committee_save', { somity_id: FS.App.activeSomityId, committee: next });
        FS.UI.toast(r.ok ? 'পদবি সরানো হয়েছে' : (r.error || 'ব্যর্থ'));
        if (r.ok) FS.App.refreshActive(true);
      };
    });
  }

  function renderFiscalAndNoc(body, state, recs, isOwner) {
    var locked = Array.isArray((state.settings || {}).locked_years) ? state.settings.locked_years : [];
    var nocs = recs.filter(function(r) { return r.kind === 'exit_settlement'; }).slice().reverse();
    var fyArchives = recs.filter(function(r) { return r.kind === 'fiscal_close'; }).slice().reverse().filter(function(r) {
      var m = FS.safeJson(r.meta_json, {});
      return !m.unlock && !!m.archive_summary;
    });
    var curYear = String(new Date().getFullYear());
    var calc = FS.LedgerCalc.compute(state);

    var fyArchHtml = fyArchives.length ? (
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">অর্থবছর আর্কাইভ সারসংক্ষেপ (' + FS.toBn(fyArchives.length) + ')</h3>' +
        fyArchives.slice(0, 10).map(function(ar) {
          var meta = FS.safeJson(ar.meta_json, {});
          var s = meta.archive_summary || {};
          return '<div class="neo-inset" style="margin-bottom:8px;padding:10px;font-size:12.5px;">' +
            '<div class="row-between"><strong>অর্থবছর ' + FS.toBn(s.fiscal_year || ar.ref_no) + '</strong>' +
              '<button class="btn btn-sm btn-blue" data-fy-csv="' + FS.esc(s.fiscal_year || ar.ref_no) + '">CSV ডাউনলোড</button></div>' +
            '<div class="muted" style="margin-top:4px;">মোট এন্ট্রি: ' + FS.toBn(s.entry_count || 0) + ' • সঞ্চয় জমা: ' + FS.taka(s.savings_in || 0) + ' • উত্তোলন: ' + FS.taka(s.withdraw_out || 0) + '</div>' +
            '<div class="muted" style="margin-top:2px;">মোট আয়: ' + FS.taka(s.income_total || 0) + ' • মোট ব্যয়: ' + FS.taka(s.expense_total || 0) + ' • ক্লোজিং তহবিল: <strong>' + FS.taka(s.closing_balance || 0) + '</strong></div>' +
          '</div>';
        }).join('') +
      '</div>'
    ) : '';

    body.innerHTML =
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 6px;">অর্থবছর ক্লোজিং, আর্কাইভ ও লক</h3>' +
        '<div class="muted" style="margin-bottom:10px;">অর্থবছর লক করলে সেই বছরের পূর্ণ লেজার ড্রাইভে আর্কাইভ হয়ে স্থায়ীভাবে সংরক্ষিত হবে এবং ভুল করে আর পরিবর্তন করা যাবে না।</div>' +
        '<div class="row-gap" style="margin-bottom:10px;">' +
          (locked.length ? locked.map(function(y) {
            return '<span class="badge badge-coral">🔒 ' + FS.toBn(y) + (isOwner ? ' <button type="button" style="border:none;background:none;color:inherit;font-weight:700;cursor:pointer;" data-fy-un="' + FS.esc(y) + '">✕</button>' : '') + '</span>';
          }).join('') : '<span class="muted">এখনো কোনো অর্থবছর লক করা হয়নি।</span>') +
        '</div>' +
        (isOwner
          ? '<div class="row-gap" style="flex-wrap:nowrap;">' +
              '<input id="fy-yr" type="number" class="neo-input" value="' + curYear + '" placeholder="2026" />' +
              '<button id="btn-fy-lock" class="btn btn-coral" style="white-space:nowrap;">অর্থবছর লক করুন</button>' +
            '</div>'
          : '') +
      '</div>' +
      fyArchHtml +
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">বিদায়ী সদস্যদের ডিজিটাল NOC আর্কাইভ (' + FS.toBn(nocs.length) + ')</h3>' +
        (nocs.length === 0
          ? '<div class="muted-center">সদস্য ট্যাবে গিয়ে যেকোনো সদস্যের "ম্যানেজ → বিদায় সেটেলমেন্ট (NOC)" থেকে নিষ্পত্তি করলে এখানে NOC সনদ সংরক্ষিত থাকবে।</div>'
          : nocs.map(function(n) {
              var meta = FS.safeJson(n.meta_json, {});
              return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
                '<div><strong>' + FS.esc(meta.member_name || n.title) + '</strong> <span class="badge">' + FS.esc(n.ref_no) + '</span>' +
                '<div class="muted">চূড়ান্ত পরিশোধ: ' + FS.taka(meta.net_payable || 0) + ' • ' + FS.esc(n.record_date) + '</div></div>' +
                '<button class="btn btn-sm btn-gold" data-open-noc="' + FS.esc(n.gov_id) + '">NOC সনদ</button>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    if (document.getElementById('btn-fy-lock')) {
      document.getElementById('btn-fy-lock').onclick = async function() {
        var r = await FS.Api.call('fiscal_year_close', {
          somity_id: FS.App.activeSomityId,
          fiscal_year: document.getElementById('fy-yr').value.trim(),
          closing_balance: calc.totalFund,
          unlock: false
        });
        FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
        if (r.ok) FS.App.refreshActive(true);
      };
    }
    body.querySelectorAll('[data-fy-un]').forEach(function(b) {
      b.onclick = async function() {
        var r = await FS.Api.call('fiscal_year_close', { somity_id: FS.App.activeSomityId, fiscal_year: b.getAttribute('data-fy-un'), unlock: true });
        FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
        if (r.ok) FS.App.refreshActive(true);
      };
    });
    body.querySelectorAll('[data-fy-csv]').forEach(function(b) {
      b.onclick = function() {
        var yr = b.getAttribute('data-fy-csv');
        var rows = [['তারিখ', 'পিরিয়ড', 'খাত', 'সদস্য আইডি', 'টাকা', 'মাধ্যম', 'নোট']];
        (state.ledger || []).forEach(function(tx) {
          if (String(tx.is_voided) === 'yes') return;
          if (FS.normalizePeriod(tx.period || '').slice(0, 4) !== yr) return;
          rows.push([FS.formatDateBn(tx.created_at), tx.period || '', FS.TX_TYPE_LABELS[tx.type] || tx.type, tx.member_id || 'অফিস', Number(tx.amount || 0), FS.WALLET_LABELS[tx.account_type] || tx.account_type, tx.note || '']);
        });
        if (global.OfflineXlsx && typeof global.OfflineXlsx.exportCsv === 'function') {
          global.OfflineXlsx.exportCsv('Ledger_Archive_' + yr + '.csv', rows);
          FS.UI.toast('অর্থবছর ' + FS.toBn(yr) + ' আর্কাইভ CSV ডাউনলোড হয়েছে ✓');
        }
      };
    });
    body.querySelectorAll('[data-open-noc]').forEach(function(b) {
      b.onclick = function() {
        var rec = nocs.find(function(x) { return x.gov_id === b.getAttribute('data-open-noc'); });
        if (!rec) return;
        var meta = FS.safeJson(rec.meta_json, {});
        FS.Governance.openNocCertificateModal(state, meta);
      };
    });
  }
})(window);
