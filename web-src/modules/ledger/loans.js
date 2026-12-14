(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  /* ==================== 2. TWO-WAY LOANS (GIVEN & TAKEN), GUARANTORS & EMI CHECKLIST ==================== */
  function renderLoans(slot, state, isStaff, isCashierPlus) {
    var calc = FS.LedgerCalc.compute(state);
    var memMap = {};
    (state.members || []).forEach(function(m) { memMap[m.member_id] = m; });
    var loans = (state.loans || []).slice().sort(function(a, b) { return Number(b.disbursed_at) - Number(a.disbursed_at); });
    var pendingLReqs = (state.loan_requests || []).filter(function(r) { return r.status === 'pending' || r.status === 'awaiting_guarantor'; })
      .sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); });
    var lrQueueHtml = pendingLReqs.length ? (
      '<div class="neo-card" style="border-left:4px solid var(--accent-blue);padding:13px;">' +
        '<div class="row-between" style="margin-bottom:8px;"><strong>সদস্যদের ঋণ আবেদন (' + FS.toBn(pendingLReqs.length) + ')</strong><span class="badge badge-blue">পর্যালোচনা</span></div>' +
        pendingLReqs.map(function(lr) {
          var isWaitG = lr.status === 'awaiting_guarantor';
          var gTxt = lr.guarantor_name
            ? ('জামিনদার: ' + FS.esc(lr.guarantor_name) + ' (' + (lr.guarantor_status === 'accepted' ? 'সম্মত ✓' : (lr.guarantor_status === 'pending' ? 'সম্মতি বাকি' : 'অফলাইন')) + ')')
            : 'জামিনদার: নেই';
          return '<div class="neo-inset" style="margin-bottom:8px;padding:10px;font-size:12.5px;">' +
            '<div class="row-between"><strong>' + FS.esc(lr.member_name) + ' • ' + FS.taka(lr.amount) + '</strong>' +
              '<span class="badge ' + (isWaitG ? 'badge-coral' : 'badge-green') + '">' + (isWaitG ? 'জামিনদার বাকি' : 'অনুমোদনের অপেক্ষায়') + '</span></div>' +
            '<div class="muted" style="margin-top:3px;">কিস্তি: ' + FS.toBn(lr.emi_count) + 'টি • ' + gTxt + '</div>' +
            '<div class="muted" style="margin-top:2px;">কারণ: ' + FS.esc(lr.purpose || '-') + '</div>' +
            (isCashierPlus
              ? '<div class="row-gap" style="margin-top:8px;justify-content:flex-end;">' +
                  (!isWaitG ? '<button class="btn btn-sm btn-green" data-lr-app="' + FS.esc(lr.lreq_id) + '" data-lr-amt="' + Number(lr.amount || 0) + '" data-lr-emi="' + Number(lr.emi_count || 10) + '" data-lr-name="' + FS.esc(lr.member_name) + '">অনুমোদন ও বিতরণ</button>' : '') +
                  '<button class="btn btn-sm btn-danger" data-lr-rej="' + FS.esc(lr.lreq_id) + '">বাতিল</button>' +
                '</div>'
              : '') +
          '</div>';
        }).join('') +
      '</div>'
    ) : '';

    slot.innerHTML = lrQueueHtml +
      '<div class="neo-card" style="padding:13px;">' +
        '<div class="row-between" style="margin-bottom:8px;">' +
          '<strong>দ্বিমুখী ঋণ ও হাওলাত (' + FS.toBn(loans.length) + ')</strong>' +
          (isCashierPlus ? '<div class="row-gap" style="gap:6px;"><button id="btn-new-loan-out" class="btn btn-sm btn-coral">+ ঋণ প্রদান</button><button id="btn-new-loan-in" class="btn btn-sm btn-gold">+ ঋণ গ্রহণ</button></div>' : '') +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">সমিতির পাওনা (Given)</div><strong style="color:var(--accent-blue);">' + FS.taka(calc.totalLoansReceivable) + '</strong></div>' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">সমিতির দেনা (Taken)</div><strong style="color:var(--accent);">' + FS.taka(calc.totalLoansPayable) + '</strong></div>' +
        '</div>' +
      '</div>' +
      (loans.length === 0
        ? '<div class="glass-card muted-center">এখনো কোনো ঋণ বা হাওলাত রেকর্ড হয়নি।</div>'
        : loans.map(function(ln) {
            var lm = FS.safeJson(ln.meta_json, {});
            var isTaken = lm.direction === 'taken';
            var m = memMap[ln.member_id];
            var displayName = m ? m.name : (lm.party_name || ln.member_id || 'বহিরাগত');
            var totalDue = Math.round(Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100));
            var emiCount = Math.max(1, Number(ln.emi_count || 1));
            var emi = Math.round(totalDue / emiCount);
            var paid = Math.round(Number(ln.paid_amount || 0));
            var rem = Math.max(0, totalDue - paid);
            var pct = totalDue > 0 ? Math.min(100, Math.round((paid / totalDue) * 100)) : 0;

            var gIds = Array.isArray(lm.guarantors) ? lm.guarantors : [];
            var gHtml = '';
            if (!isTaken && gIds.length) {
              var gNames = gIds.map(function(gid) { return memMap[gid] ? memMap[gid].name : gid; });
              var gCover = gIds.reduce(function(acc, gid) { return acc + (calc.memberPrincipal[gid] || 0); }, 0);
              var isRisk = gCover < rem;
              gHtml = '<div class="guarantor-box ' + (isRisk ? 'risk' : '') + '">জামিনদার: <strong>' + FS.esc(gNames.join(', ')) + '</strong> • সঞ্চয় কভারেজ: <strong>' + FS.taka(gCover) + '</strong> ' + (isRisk ? '(ঝুঁকি: বকেয়ার চেয়ে কম)' : '(সুরক্ষিত ✓)') + '</div>';
            }

            var marks = Array.isArray(lm.emi_marks) ? lm.emi_marks : [];
            var emiHtml = '';
            if (emiCount > 1 && emiCount <= 24) {
              var pills = '';
              for (var ei = 1; ei <= emiCount; ei++) {
                var isP = marks.indexOf(ei) !== -1 || (paid >= ei * emi);
                pills += '<button type="button" class="emi-pill ' + (isP ? 'paid' : '') + '" data-emi-repay="' + FS.esc(ln.loan_id) + '" data-emi-idx="' + ei + '" data-emi-amt="' + Math.min(emi, rem) + '">' + (isP ? '✓ ' : '') + FS.toBn(ei) + '</button>';
              }
              emiHtml = '<div class="emi-grid">' + pills + '</div>';
            }

            return '<div class="neo-card" style="border-left:4px solid ' + (isTaken ? '#DC2626' : '#3B82F6') + ';">' +
              '<div class="row-between">' +
                '<div><strong>' + FS.esc(displayName) + '</strong> <span class="badge ' + (isTaken ? 'badge-coral' : 'badge-blue') + '">' + (isTaken ? 'সমিতির দেনা' : 'সমিতির পাওনা') + '</span></div>' +
                '<span class="badge ' + (ln.status === 'closed' ? 'badge-green' : 'badge-coral') + '">' + (ln.status === 'closed' ? 'পরিশোধিত ✓' : 'চলমান') + '</span>' +
              '</div>' +
              '<div class="muted" style="margin:5px 0 6px;">আসল: ' + FS.taka(ln.principal) + ' • হার: ' + FS.toBn(ln.profit_rate) + '% • মোট: ' + FS.taka(totalDue) + ' • কিস্তি: <strong>' + FS.taka(emi) + '</strong></div>' +
              (lm.principal_paid || lm.interest_paid ? '<div class="muted" style="margin-bottom:6px;">আসল পরিশোধ: ' + FS.taka(lm.principal_paid || 0) + ' • সুদ/চার্জ: ' + FS.taka(lm.interest_paid || 0) + '</div>' : '') +
              '<div class="neo-prog-track"><div class="neo-prog-fill" style="width:' + pct + '%;"></div></div>' +
              gHtml +
              emiHtml +
              '<div class="row-between" style="margin-top:9px;">' +
                '<span class="muted">মোট পরিশোধ: ' + FS.taka(paid) + ' • বাকি: <strong style="color:var(--accent);">' + FS.taka(rem) + '</strong></span>' +
                (isStaff && ln.status === 'active'
                  ? '<button class="btn btn-sm btn-green" data-adv-repay="' + FS.esc(ln.loan_id) + '" data-emi="' + Math.min(emi, rem) + '">আসল ও সুদ পরিশোধ</button>'
                  : '') +
              '</div>' +
            '</div>';
          }).join('')
      );

    function openAdvLoanModal(direction) {
      var isTaken = direction === 'taken';
      var activeMems = (state.members || []).filter(function(m) { return m.status === 'active'; });
      var mult = Number((state.settings || {}).max_loan_multiplier || 3);
      var mOpts = activeMems.map(function(m) {
        var sav = calc.memberPrincipal[m.member_id] || 0;
        return '<option value="' + FS.esc(m.member_id) + '">' + FS.esc(m.name) + ' (সঞ্চয়: ' + FS.taka(sav) + ' | সীমা: ' + FS.taka(sav * mult) + ')</option>';
      }).join('');

      FS.UI.openModal(isTaken ? 'সমিতি ঋণ/হাওলাত গ্রহণ (দেনা)' : 'ঋণ/হাওলাত প্রদান ও জামিনদার',
        '<label class="field-lbl">পক্ষের ধরন</label>' +
        '<select id="al-ptype" class="neo-select">' +
          '<option value="member" ' + (!isTaken ? 'selected' : '') + '>সমিতির সদস্য</option>' +
          '<option value="external" ' + (isTaken ? 'selected' : '') + '>বহিরাগত ব্যক্তি / প্রতিষ্ঠান</option>' +
        '</select>' +
        '<div id="al-mem-wrap" class="' + (isTaken ? 'hidden' : '') + '"><label class="field-lbl">সদস্য নির্বাচন</label><select id="al-mem" class="neo-select">' + mOpts + '</select></div>' +
        '<div id="al-ext-wrap" class="' + (!isTaken ? 'hidden' : '') + '"><label class="field-lbl">' + (isTaken ? 'ঋণদাতার নাম *' : 'ঋণগ্রহীতার নাম *') + '</label><input id="al-pname" class="neo-input" placeholder="পূর্ণ নাম লিখুন" /></div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">আসল টাকা (৳) *</label><input id="al-prin" type="number" class="neo-input" value="10000" /></div>' +
          '<div><label class="field-lbl">সুদ / মুনাফার হার (%)</label><input id="al-rate" type="number" class="neo-input" value="' + (isTaken ? '0' : '10') + '" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">কিস্তির সংখ্যা (EMI)</label><input id="al-emi" type="number" class="neo-input" value="' + (isTaken ? '1' : '10') + '" /></div>' +
          '<div><label class="field-lbl">অ্যাকাউন্ট মাধ্যম</label><select id="al-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select></div>' +
        '</div>' +
        (!isTaken ?
          '<div class="grid-2">' +
            '<div><label class="field-lbl">জামিনদার ১ (ঐচ্ছিক)</label><select id="al-g1" class="neo-select"><option value="">-- নেই --</option>' + mOpts + '</select></div>' +
            '<div><label class="field-lbl">জামিনদার ২ (ঐচ্ছিক)</label><select id="al-g2" class="neo-select"><option value="">-- নেই --</option>' + mOpts + '</select></div>' +
          '</div>' +
          '<div id="al-risk-box" class="guarantor-box"></div>' : '') +
        '<label class="field-lbl">বিবরণ / নোট</label><input id="al-note" class="neo-input" />' +
        '<button id="btn-al-go" class="btn btn-coral" style="width:100%;margin-top:14px;">' + (isTaken ? 'ঋণ গ্রহণ (দেনা) সেভ করুন' : 'ঋণ অনুমোদন ও বিতরণ করুন') + '</button>',
        function() {
          document.getElementById('al-ptype').onchange = function(e) {
            var ext = e.target.value === 'external';
            document.getElementById('al-mem-wrap').classList.toggle('hidden', ext);
            document.getElementById('al-ext-wrap').classList.toggle('hidden', !ext);
          };
          function updRisk() {
            var box = document.getElementById('al-risk-box');
            if (!box) return;
            var p = Number(document.getElementById('al-prin').value || 0);
            var g1 = document.getElementById('al-g1').value;
            var g2 = document.getElementById('al-g2').value;
            var cov = (g1 ? (calc.memberPrincipal[g1] || 0) : 0) + (g2 && g2 !== g1 ? (calc.memberPrincipal[g2] || 0) : 0);
            var isR = (g1 || g2) && cov < p;
            box.className = 'guarantor-box' + (isR ? ' risk' : '');
            box.textContent = (g1 || g2)
              ? ('জামিনদারদের মোট সঞ্চয় কভারেজ: ' + FS.taka(cov) + (isR ? ' — সতর্কতা: ঋণের চেয়ে কম!' : ' — ঋণ কভার করে ✓'))
              : 'জামিনদার সিলেক্ট করলে সঞ্চয় কভারেজ ঝুঁকি চেক দেখাবে।';
          }
          ['al-prin', 'al-g1', 'al-g2'].forEach(function(id) {
            var el = document.getElementById(id);
            if (el) el.oninput = el.onchange = updRisk;
          });
          updRisk();

          document.getElementById('btn-al-go').onclick = async function() {
            var pType = document.getElementById('al-ptype').value;
            var mid = pType === 'member' ? document.getElementById('al-mem').value : '';
            var mem = activeMems.find(function(x) { return x.member_id === mid; });
            var pName = pType === 'external' ? document.getElementById('al-pname').value.trim() : (mem ? mem.name : '');
            var gs = [];
            if (!isTaken) {
              var g1v = document.getElementById('al-g1').value;
              var g2v = document.getElementById('al-g2').value;
              if (g1v) gs.push(g1v);
              if (g2v && g2v !== g1v) gs.push(g2v);
            }
            var r = await FS.Api.call('loan_advanced_create', {
              somity_id: FS.App.activeSomityId,
              direction: direction, party_type: pType, member_id: mid, party_name: pName,
              principal: Number(document.getElementById('al-prin').value || 0),
              profit_rate: Number(document.getElementById('al-rate').value || 0),
              emi_count: Math.max(1, Number(document.getElementById('al-emi').value || 1)),
              account_type: document.getElementById('al-acc').value,
              guarantors: gs,
              note: document.getElementById('al-note').value.trim()
            });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
      );
    }

    function openAdvRepayModal(loanId, defAmt, emiIdx) {
      FS.UI.openModal('ঋণ পরিশোধ (আসল ও সুদ আলাদা)' + (emiIdx ? ' — কিস্তি #' + FS.toBn(emiIdx) : ''),
        '<div class="grid-2">' +
          '<div><label class="field-lbl">মূল/আসল পরিশোধ (৳)</label><input id="ar-prin" type="number" class="neo-input" value="' + defAmt + '" /></div>' +
          '<div><label class="field-lbl">সুদ / মুনাফা / চার্জ (৳)</label><input id="ar-int" type="number" class="neo-input" value="0" /></div>' +
        '</div>' +
        '<div class="muted" style="margin-top:6px;">সুদ/চার্জের অংশ আলাদাভাবে সমিতির আয় বা খরচে হিসাব হবে।</div>' +
        '<label class="field-lbl">মাধ্যম</label><select id="ar-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select>' +
        '<button id="btn-ar-save" class="btn btn-green" style="width:100%;margin-top:14px;">পরিশোধ সংরক্ষণ করুন</button>',
        function() {
          document.getElementById('btn-ar-save').onclick = async function() {
            var r = await FS.Api.call('loan_advanced_repay', {
              somity_id: FS.App.activeSomityId, loan_id: loanId,
              principal_amount: Number(document.getElementById('ar-prin').value || 0),
              interest_amount: Number(document.getElementById('ar-int').value || 0),
              account_type: document.getElementById('ar-acc').value,
              emi_index: emiIdx || 0
            });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
      );
    }

    if (document.getElementById('btn-new-loan-out')) document.getElementById('btn-new-loan-out').onclick = function() { openAdvLoanModal('given'); };
    if (document.getElementById('btn-new-loan-in')) document.getElementById('btn-new-loan-in').onclick = function() { openAdvLoanModal('taken'); };
    slot.querySelectorAll('[data-adv-repay]').forEach(function(b) {
      b.onclick = function() { openAdvRepayModal(b.getAttribute('data-adv-repay'), Number(b.getAttribute('data-emi') || 0), 0); };
    });
    slot.querySelectorAll('[data-emi-repay]').forEach(function(b) {
      b.onclick = function() {
        if (!isStaff || b.classList.contains('paid')) return;
        openAdvRepayModal(b.getAttribute('data-emi-repay'), Number(b.getAttribute('data-emi-amt') || 0), Number(b.getAttribute('data-emi-idx') || 0));
      };
    });
    slot.querySelectorAll('[data-lr-app]').forEach(function(b) {
      b.onclick = function() {
        var lrId = b.getAttribute('data-lr-app');
        var defAmt = Number(b.getAttribute('data-lr-amt') || 0);
        var defEmi = Number(b.getAttribute('data-lr-emi') || 10);
        var mName = b.getAttribute('data-lr-name') || 'সদস্য';
        FS.UI.openModal('ঋণ অনুমোদন ও বিতরণ — ' + mName,
          '<div class="grid-2">' +
            '<div><label class="field-lbl">অনুমোদিত আসল (৳)</label><input id="lra-amt" type="number" class="neo-input" value="' + defAmt + '" /></div>' +
            '<div><label class="field-lbl">মুনাফার হার (%)</label><input id="lra-rate" type="number" class="neo-input" value="10" /></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">কিস্তি সংখ্যা (EMI)</label><input id="lra-emi" type="number" class="neo-input" value="' + defEmi + '" /></div>' +
            '<div><label class="field-lbl">বিতরণ ওয়ালেট</label><select id="lra-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select></div>' +
          '</div>' +
          '<label class="field-lbl">অ্যাডমিন নোট (ঐচ্ছিক)</label><input id="lra-note" class="neo-input" placeholder="অনুমোদিত" />' +
          '<button id="btn-lra-go" class="btn btn-green" style="width:100%;margin-top:14px;">অনুমোদন ও টাকা বিতরণ করুন ✓</button>',
          function() {
            document.getElementById('btn-lra-go').onclick = async function() {
              var btn = document.getElementById('btn-lra-go');
              btn.disabled = true; btn.textContent = 'বিতরণ হচ্ছে...';
              var r = await FS.Api.call('loan_req_review', {
                somity_id: FS.App.activeSomityId, lreq_id: lrId, decision: 'approve',
                principal: Number(document.getElementById('lra-amt').value || defAmt),
                profit_rate: Number(document.getElementById('lra-rate').value || 0),
                emi_count: Number(document.getElementById('lra-emi').value || defEmi),
                account_type: document.getElementById('lra-acc').value,
                admin_note: document.getElementById('lra-note').value.trim()
              });
              btn.disabled = false; btn.textContent = 'অনুমোদন ও টাকা বিতরণ করুন ✓';
              FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            };
          }
        );
      };
    });
    slot.querySelectorAll('[data-lr-rej]').forEach(function(b) {
      b.onclick = function() {
        var lrId = b.getAttribute('data-lr-rej');
        FS.UI.confirmModal('ঋণ আবেদন বাতিল', 'আপনি কি এই ঋণের আবেদনটি বাতিল করতে চান?', 'হ্যাঁ, বাতিল করুন', async function() {
          var r = await FS.Api.call('loan_req_review', { somity_id: FS.App.activeSomityId, lreq_id: lrId, decision: 'reject' });
          FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
          if (r.ok) FS.App.refreshActive(true);
        }, true);
      };
    });
  }


  function renderMemberOwnLoans(slot, state) {
    var session = FS.Auth.getSession();
    var uid = session && session.user ? session.user.user_id : '';
    var myMem = (state.members || []).find(function(m) { return m.user_id === uid && m.status === 'active'; });
    var myLoans = myMem ? (state.loans || []).filter(function(ln) { return ln.member_id === myMem.member_id; }) : [];
    var allLReqs = (state.loan_requests || []).slice().sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); });
    var myGuarReqs = allLReqs.filter(function(r) { return r.guarantor_user_id === uid && r.guarantor_status === 'pending' && r.status === 'awaiting_guarantor'; });
    var myOwnReqs = allLReqs.filter(function(r) { return r.user_id === uid; });
    var isZeroShare = myMem && myMem.shares !== undefined && myMem.shares !== '' && Number(myMem.shares) === 0;

    var guarHtml = myGuarReqs.map(function(gr) {
      return '<div class="glass-card" style="border-left:4px solid #F59E0B;padding:12px 14px;margin-bottom:12px;">' +
        '<div class="row-between"><span class="badge badge-coral">জামিনদার সম্মতি অনুরোধ</span><span class="muted">' + FS.formatDateBn(gr.created_at) + '</span></div>' +
        '<div style="font-weight:700;margin-top:6px;">' + FS.esc(gr.member_name) + ' — ' + FS.taka(gr.amount) + ' (' + FS.toBn(gr.emi_count) + ' কিস্তি)</div>' +
        '<div class="muted" style="margin-top:3px;">কারণ: ' + FS.esc(gr.purpose || '-') + '</div>' +
        '<div class="grid-2" style="gap:8px;margin-top:10px;">' +
          '<button class="btn btn-sm btn-green" data-gr-act="accept" data-gr-id="' + FS.esc(gr.lreq_id) + '">জামিনদার সম্মতি দিন ✓</button>' +
          '<button class="btn btn-sm btn-danger" data-gr-act="decline" data-gr-id="' + FS.esc(gr.lreq_id) + '">বাতিল</button>' +
        '</div>' +
      '</div>';
    }).join('');

    var reqsHtml = myOwnReqs.length ? (
      '<div class="neo-card" style="padding:12px 14px;">' +
        '<strong style="display:block;margin-bottom:8px;">আমার ঋণ আবেদনসমূহ (' + FS.toBn(myOwnReqs.length) + ')</strong>' +
        myOwnReqs.slice(0, 6).map(function(rq) {
          var stLbl = rq.status === 'awaiting_guarantor' ? 'জামিনদার অপেক্ষায়'
            : (rq.status === 'pending' ? 'অ্যাডমিন অনুমোদনের অপেক্ষায়'
            : (rq.status === 'approved' ? 'অনুমোদিত ✓' : (rq.status === 'cancelled' ? 'বাতিলকৃত' : 'বাতিল')));
          var stCls = rq.status === 'approved' ? 'badge-green' : ((rq.status === 'rejected' || rq.status === 'cancelled') ? 'badge-coral' : 'badge-blue');
          var canCancel = rq.status === 'pending' || rq.status === 'awaiting_guarantor';
          return '<div class="neo-inset" style="margin-bottom:7px;padding:9px;font-size:12.5px;">' +
            '<div class="row-between"><strong>' + FS.taka(rq.amount) + ' (' + FS.toBn(rq.emi_count) + ' কিস্তি)</strong><span class="badge ' + stCls + '">' + stLbl + '</span></div>' +
            '<div class="muted" style="margin-top:2px;">' + FS.esc(rq.purpose || '-') + (rq.guarantor_name ? (' • জামিনদার: ' + FS.esc(rq.guarantor_name)) : '') + '</div>' +
            (rq.admin_note ? '<div class="muted" style="margin-top:2px;">নোট: ' + FS.esc(rq.admin_note) + '</div>' : '') +
            (canCancel ? '<div style="text-align:right;margin-top:6px;"><button type="button" class="btn btn-sm btn-danger" data-mlr-cancel="' + FS.esc(rq.lreq_id) + '">আবেদন বাতিল করুন</button></div>' : '') +
          '</div>';
        }).join('') +
      '</div>'
    ) : '';

    var applyBtnHtml = (myMem && !isZeroShare)
      ? '<button id="btn-mem-loan-apply" class="btn btn-coral" style="width:100%;margin-bottom:12px;">' + FSIcons.svg('plus', 15) + ' নতুন ঋণের আবেদন করুন</button>'
      : '';

    var loansHtml = !myLoans.length
      ? '<div class="neo-card muted-center">আপনার নামে বর্তমানে কোনো চলমান ঋণ নেই ✓</div>'
      : myLoans.map(function(ln) {
          var totalDue = Math.round(Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100));
          var paid = Math.round(Number(ln.paid_amount || 0));
          var rem = Math.max(0, totalDue - paid);
          var pct = totalDue > 0 ? Math.min(100, Math.round((paid / totalDue) * 100)) : 0;
          var emi = Math.round(totalDue / Math.max(1, Number(ln.emi_count || 1)));
          return '<div class="neo-card">' +
            '<div class="row-between"><strong>ঋণ নং: ' + FS.esc(ln.loan_id) + '</strong>' +
              '<span class="badge ' + (ln.status === 'closed' ? 'badge-green' : 'badge-coral') + '">' + (ln.status === 'closed' ? 'পরিশোধিত ✓' : 'চলমান') + '</span></div>' +
            '<div class="muted" style="margin:6px 0;">আসল: ' + FS.taka(ln.principal) + ' • মুনাফা: ' + FS.toBn(ln.profit_rate) + '% • মোট: ' + FS.taka(totalDue) + ' • কিস্তি: ' + FS.taka(emi) + '</div>' +
            '<div class="neo-prog-track"><div class="neo-prog-fill" style="width:' + pct + '%;"></div></div>' +
            '<div class="row-between" style="margin-top:8px;"><span class="muted">পরিশোধ: ' + FS.taka(paid) + '</span><strong style="color:var(--accent);">বাকি: ' + FS.taka(rem) + '</strong></div>' +
          '</div>';
        }).join('');

    slot.innerHTML = guarHtml + applyBtnHtml + reqsHtml + loansHtml;

    slot.querySelectorAll('[data-mlr-cancel]').forEach(function(b) {
      b.onclick = function() {
        var lid = b.getAttribute('data-mlr-cancel');
        FS.UI.confirmModal('ঋণ আবেদন বাতিল', 'আপনি কি আপনার এই পেন্ডিং ঋণ আবেদনটি বাতিল করতে চান?', 'হ্যাঁ, বাতিল করুন', async function() {
          var r = await FS.Api.call('loan_req_cancel', { somity_id: FS.App.activeSomityId, lreq_id: lid });
          FS.UI.toast(r.ok ? r.message : (r.error || 'বাতিল করতে ব্যর্থ'));
          if (r.ok) FS.App.refreshActive(true);
        }, true);
      };
    });
    slot.querySelectorAll('[data-gr-act]').forEach(function(b) {
      b.onclick = async function() {
        b.disabled = true;
        var r = await FS.Api.call('loan_req_guarantor', {
          somity_id: FS.App.activeSomityId,
          lreq_id: b.getAttribute('data-gr-id'),
          decision: b.getAttribute('data-gr-act')
        });
        FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
        if (r.ok) FS.App.refreshActive(true);
        else b.disabled = false;
      };
    });

    if (document.getElementById('btn-mem-loan-apply')) {
      document.getElementById('btn-mem-loan-apply').onclick = function() {
        var otherMems = (state.members || []).filter(function(m) { return m.status === 'active' && m.member_id !== myMem.member_id; });
        var gOpts = '<option value="">-- জামিনদার ছাড়া (ঐচ্ছিক) --</option>' + otherMems.map(function(m) {
          return '<option value="' + FS.esc(m.member_id) + '">' + FS.esc(m.name) + ' (#' + FS.esc(FS.padMemberNo(m.member_no)) + ')</option>';
        }).join('');
        FS.UI.openModal('নতুন ঋণের আবেদন',
          '<div class="grid-2">' +
            '<div><label class="field-lbl">ঋণের পরিমাণ (৳) *</label><input id="mlr-amt" type="number" class="neo-input" placeholder="10000" /></div>' +
            '<div><label class="field-lbl">কিস্তির সংখ্যা (EMI)</label><input id="mlr-emi" type="number" class="neo-input" value="10" /></div>' +
          '</div>' +
          '<label class="field-lbl">জামিনদার নির্বাচন (ঐচ্ছিক — অ্যাপ ইউজার হলে তাঁর সম্মতি লাগবে)</label>' +
          '<select id="mlr-guar" class="neo-select">' + gOpts + '</select>' +
          '<label class="field-lbl">ঋণের কারণ / উদ্দেশ্য *</label>' +
          '<textarea id="mlr-purp" class="neo-textarea" rows="2" placeholder="যেমন: ব্যবসা সম্প্রসারণ / জরুরি প্রয়োজন"></textarea>' +
          '<button id="btn-mlr-send" class="btn btn-coral" style="width:100%;margin-top:14px;">ঋণের আবেদন পাঠান</button>',
          function() {
            document.getElementById('btn-mlr-send').onclick = async function() {
              var b = document.getElementById('btn-mlr-send');
              b.disabled = true; b.textContent = 'পাঠানো হচ্ছে...';
              var r = await FS.Api.call('loan_req_submit', {
                somity_id: FS.App.activeSomityId,
                amount: Number(document.getElementById('mlr-amt').value || 0),
                emi_count: Number(document.getElementById('mlr-emi').value || 10),
                guarantor_member_id: document.getElementById('mlr-guar').value,
                purpose: document.getElementById('mlr-purp').value.trim()
              });
              b.disabled = false; b.textContent = 'ঋণের আবেদন পাঠান';
              FS.UI.toast(r.ok ? r.message : (r.error || 'আবেদন ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            };
          }
        );
      };
    }
  }

  FS._LedgerLoans = {
    renderLoans: renderLoans,
    renderMemberOwnLoans: renderMemberOwnLoans
  };
})(window);
