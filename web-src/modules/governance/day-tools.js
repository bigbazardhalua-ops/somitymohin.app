(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  function getUpcomingMeeting(state) {
    var list = (state && state.governance || []).filter(function(r) {
      return r.kind === 'meeting' && r.status === 'আসন্ন';
    }).sort(function(a, b) {
      return Number(b.created_at || 0) - Number(a.created_at || 0);
    });
    return list[0] || null;
  }

  function summarizeRsvps(meta) {
    var rsvps = (meta && meta.rsvps && typeof meta.rsvps === 'object') ? meta.rsvps : {};
    var yesList = [], noList = [];
    Object.keys(rsvps).forEach(function(k) {
      var item = rsvps[k];
      if (!item) return;
      if (item.status === 'yes') yesList.push(item);
      else if (item.status === 'no') noList.push(item);
    });
    return { yesList: yesList, noList: noList, map: rsvps };
  }

  /* ==================== 1. UPCOMING MEETING RSVP + ABSENCE REASON + MEMBER QUESTIONS ==================== */
  function openAbsenceReasonModal(govId, meetingTitle, existingReason) {
    FS.UI.openModal('অনুপস্থিতির কারণ — ' + (meetingTitle || 'সভা'),
      '<div class="neo-inset muted" style="margin-bottom:10px;font-size:12px;">মিটিংয়ে উপস্থিত থাকতে না পারলে অনুগ্রহ করে সংক্ষিপ্ত কারণ লিখুন যাতে কমিটি তা রেকর্ড রাখতে পারে।</div>' +
      '<label class="field-lbl">থাকতে না পারার কারণ *</label>' +
      '<textarea id="mr-reason" class="neo-textarea" rows="3" placeholder="যেমন: জরুরি পারিবারিক কাজ / অফিসের দায়িত্ব / অসুস্থতা">' + FS.esc(existingReason || '') + '</textarea>' +
      '<button id="btn-mr-no-save" class="btn btn-coral" style="width:100%;margin-top:12px;">কারণসহ জমা দিন ✓</button>',
      function() {
        document.getElementById('btn-mr-no-save').onclick = async function() {
          var reason = document.getElementById('mr-reason').value.trim();
          if (reason.length < 2) return FS.UI.toast('অনুপস্থিতির কারণ লিখুন');
          var b = document.getElementById('btn-mr-no-save');
          b.disabled = true; b.textContent = 'সংরক্ষণ হচ্ছে...';
          var r = await FS.Api.call('meeting_rsvp', {
            somity_id: FS.App.activeSomityId,
            gov_id: govId,
            rsvp_status: 'no',
            reason: reason
          });
          b.disabled = false; b.textContent = 'কারণসহ জমা দিন ✓';
          FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
          if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
        };
      }
    );
  }

  function openMeetingDetailsModal(state, meetingRec, canAnswer) {
    if (!meetingRec) return;
    var meta = FS.safeJson ? FS.safeJson(meetingRec.meta_json, {}) : {};
    var rs = summarizeRsvps(meta);
    var qs = Array.isArray(meta.questions) ? meta.questions.slice().reverse() : [];

    var rsvpDetailHtml =
      '<div class="grid-2" style="margin-bottom:8px;">' +
        '<div class="neo-inset" style="padding:8px;"><div class="muted">উপস্থিত থাকবেন</div><strong style="color:var(--accent-green);">✓ ' + FS.toBn(rs.yesList.length) + ' জন</strong></div>' +
        '<div class="neo-inset" style="padding:8px;"><div class="muted">থাকতে পারবেন না</div><strong style="color:var(--accent);">✕ ' + FS.toBn(rs.noList.length) + ' জন</strong></div>' +
      '</div>' +
      (rs.yesList.length
        ? '<div class="neo-inset" style="margin-bottom:8px;font-size:12px;"><strong>উপস্থিত থাকবেন:</strong> ' + rs.yesList.map(function(x) { return FS.esc(x.name); }).join(', ') + '</div>'
        : '') +
      (rs.noList.length
        ? '<div class="neo-inset" style="margin-bottom:10px;font-size:12px;"><strong style="color:var(--accent);">অনুপস্থিতির কারণসমূহ:</strong>' +
            rs.noList.map(function(x) {
              return '<div style="margin-top:4px;border-top:1px dashed rgba(148,163,184,0.25);padding-top:4px;"><strong>' + FS.esc(x.name) + ':</strong> ' + FS.esc(x.reason || '-') + '</div>';
            }).join('') +
          '</div>'
        : '');

    var qsHtml = qs.length === 0
      ? '<div class="neo-inset muted-center" style="font-size:12px;">এখনো কোনো প্রশ্ন বা প্রস্তাবনা জমা পড়েনি।</div>'
      : qs.map(function(q) {
          return '<div class="neo-inset" style="margin-bottom:7px;font-size:12.5px;">' +
            '<div class="row-between"><strong>' + FS.esc(q.name || 'সদস্য') + '</strong><span class="muted" style="font-size:11px;">' + FS.formatDateBn(q.created_at) + '</span></div>' +
            '<div style="margin-top:3px;">প্রশ্ন: ' + FS.esc(q.question) + '</div>' +
            (q.answer
              ? '<div style="margin-top:5px;padding-top:4px;border-top:1px dashed rgba(148,163,184,0.3);color:var(--accent-green);"><strong>উত্তর (' + FS.esc(q.answered_by || 'অ্যাডমিন') + '):</strong> ' + FS.esc(q.answer) + '</div>'
              : (canAnswer
                  ? '<div class="row-gap" style="margin-top:6px;flex-wrap:nowrap;">' +
                      '<input class="neo-input" style="flex:1;padding:6px 8px;font-size:12px;" data-mq-ans-inp="' + FS.esc(q.q_id) + '" placeholder="অফিশিয়াল উত্তর লিখুন..." />' +
                      '<button type="button" class="btn btn-sm btn-green" data-mq-ans-btn="' + FS.esc(q.q_id) + '">উত্তর</button>' +
                    '</div>'
                  : '')) +
          '</div>';
        }).join('');

    FS.UI.openModal('মিটিং উপস্থিতি ও প্রশ্ন — ' + (meetingRec.title || 'সভা'),
      '<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
        '<div><strong>তারিখ:</strong> ' + FS.esc(meetingRec.record_date || '-') + (meta.meet_time ? (' • ' + FS.esc(meta.meet_time)) : '') + '</div>' +
        (meta.venue ? '<div><strong>স্থান:</strong> ' + FS.esc(meta.venue) + '</div>' : '') +
        (meta.agenda ? '<div class="muted" style="margin-top:3px;">আলোচ্য বিষয়: ' + FS.esc(meta.agenda) + '</div>' : '') +
      '</div>' +
      rsvpDetailHtml +
      '<div style="font-weight:700;margin:10px 0 6px;">অগ্রিম প্রশ্ন ও প্রস্তাবনা (' + FS.toBn(qs.length) + ')</div>' +
      '<div class="row-gap" style="margin-bottom:10px;flex-wrap:nowrap;">' +
        '<input id="mq-new-inp" class="neo-input" style="flex:1;" placeholder="মিটিংয়ের জন্য আপনার প্রশ্ন বা প্রস্তাবনা লিখুন..." />' +
        '<button id="btn-mq-send" class="btn btn-sm btn-coral">পাঠান</button>' +
      '</div>' +
      '<div style="max-height:38vh;overflow-y:auto;">' + qsHtml + '</div>',
      function(root) {
        document.getElementById('btn-mq-send').onclick = async function() {
          var qTxt = document.getElementById('mq-new-inp').value.trim();
          if (qTxt.length < 3) return FS.UI.toast('কমপক্ষে ৩ অক্ষরের প্রশ্ন বা প্রস্তাবনা লিখুন');
          var b = document.getElementById('btn-mq-send');
          b.disabled = true;
          var r = await FS.Api.call('meeting_question_add', {
            somity_id: FS.App.activeSomityId,
            gov_id: meetingRec.gov_id,
            question: qTxt
          });
          b.disabled = false;
          FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
          if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
        };
        root.querySelectorAll('[data-mq-ans-btn]').forEach(function(btn) {
          btn.onclick = async function() {
            var qid = btn.getAttribute('data-mq-ans-btn');
            var inp = root.querySelector('[data-mq-ans-inp="' + qid + '"]');
            var ans = inp ? inp.value.trim() : '';
            if (!ans) return FS.UI.toast('উত্তর লিখুন');
            btn.disabled = true;
            var r = await FS.Api.call('meeting_question_add', {
              somity_id: FS.App.activeSomityId,
              gov_id: meetingRec.gov_id,
              q_id: qid,
              answer: ans
            });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            else btn.disabled = false;
          };
        });
      }
    );
  }

  function renderUpcomingMeetingHomeCard(state) {
    var rec = getUpcomingMeeting(state);
    if (!rec) return '';
    var session = FS.Auth ? FS.Auth.getSession() : null;
    var myUid = session && session.user ? session.user.user_id : '';
    var meta = FS.safeJson ? FS.safeJson(rec.meta_json, {}) : {};
    var rs = summarizeRsvps(meta);
    var myRsvp = rs.map[myUid] || null;
    var qCount = Array.isArray(meta.questions) ? meta.questions.length : 0;

    return '<div class="neo-card" style="border-left:4px solid var(--accent-blue);padding:13px;">' +
      '<div class="row-between" style="margin-bottom:6px;">' +
        '<div><span class="badge badge-blue">আগামী মিটিং / RSVP</span><div style="font-weight:700;font-size:15px;margin-top:4px;">' + FS.esc(rec.title) + '</div></div>' +
        '<span class="badge badge-green">✓ ' + FS.toBn(rs.yesList.length) + ' • ✕ ' + FS.toBn(rs.noList.length) + '</span>' +
      '</div>' +
      '<div class="muted" style="font-size:12px;">📅 ' + FS.esc(rec.record_date || '-') + (meta.meet_time ? (' • ⏰ ' + FS.esc(meta.meet_time)) : '') + (meta.venue ? (' • 📍 ' + FS.esc(meta.venue)) : '') + '</div>' +
      (meta.agenda ? '<div class="neo-inset" style="margin-top:7px;padding:8px 10px;font-size:12px;"><strong>আলোচ্য বিষয়:</strong> ' + FS.esc(meta.agenda) + '</div>' : '') +
      (myRsvp
        ? '<div class="muted" style="margin-top:6px;font-size:12px;">আপনার উত্তর: <strong style="color:' + (myRsvp.status === 'yes' ? 'var(--accent-green)' : 'var(--accent)') + ';">' +
            (myRsvp.status === 'yes' ? 'উপস্থিত থাকব ✓' : ('থাকতে পারব না — ' + FS.esc(myRsvp.reason || ''))) +
          '</strong></div>'
        : '') +
      '<div class="grid-2" style="gap:7px;margin-top:9px;">' +
        '<button id="hm-rsvp-yes" class="btn btn-sm ' + (myRsvp && myRsvp.status === 'yes' ? 'btn-green' : 'btn-blue') + '">উপস্থিত থাকব ✓</button>' +
        '<button id="hm-rsvp-no" class="btn btn-sm ' + (myRsvp && myRsvp.status === 'no' ? 'btn-danger' : '') + '">থাকতে পারব না</button>' +
      '</div>' +
      '<button id="hm-rsvp-qa" class="btn btn-sm btn-gold" style="width:100%;margin-top:7px;">প্রশ্ন / প্রস্তাবনা করুন ও তালিকা দেখুন (' + FS.toBn(qCount) + ')</button>' +
    '</div>';
  }

  function bindUpcomingMeetingHomeCard(container, state) {
    var rec = getUpcomingMeeting(state);
    if (!rec || !container) return;
    var session = FS.Auth ? FS.Auth.getSession() : null;
    var myUid = session && session.user ? session.user.user_id : '';
    var meta = FS.safeJson ? FS.safeJson(rec.meta_json, {}) : {};
    var myRsvp = (meta.rsvps && meta.rsvps[myUid]) || null;
    var canAns = ['owner', 'admin'].indexOf(state.role) !== -1;

    var yesBtn = document.getElementById('hm-rsvp-yes');
    if (yesBtn) {
      yesBtn.onclick = async function() {
        yesBtn.disabled = true;
        var r = await FS.Api.call('meeting_rsvp', {
          somity_id: FS.App.activeSomityId,
          gov_id: rec.gov_id,
          rsvp_status: 'yes'
        });
        FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
        if (r.ok) FS.App.refreshActive(true);
        else yesBtn.disabled = false;
      };
    }
    var noBtn = document.getElementById('hm-rsvp-no');
    if (noBtn) {
      noBtn.onclick = function() {
        openAbsenceReasonModal(rec.gov_id, rec.title, myRsvp && myRsvp.status === 'no' ? myRsvp.reason : '');
      };
    }
    var qaBtn = document.getElementById('hm-rsvp-qa');
    if (qaBtn) {
      qaBtn.onclick = function() { openMeetingDetailsModal(state, rec, canAns); };
    }
  }

  /* ==================== 2. RECEIPT NUMBER AUTHENTICITY VERIFIER ==================== */
  function verifyReceiptInState(state, queryStr) {
    var q = String(queryStr || '').trim().toUpperCase();
    if (!q) return { found: false, error: 'রসিদ নম্বর বা যাচাই কোড (VRF-...) লিখুন' };
    var ledger = (state && state.ledger) || [];
    var matched = null;
    var matchedCode = '';
    for (var i = 0; i < ledger.length; i++) {
      var tx = ledger[i];
      var code = (FS.Reports && typeof FS.Reports.computeReceiptCode === 'function')
        ? FS.Reports.computeReceiptCode(tx) : '';
      if (String(tx.tx_id || '').toUpperCase() === q || (code && code.toUpperCase() === q)) {
        matched = tx;
        matchedCode = code;
        break;
      }
    }
    if (!matched) {
      return { found: false, valid: false, message: 'এই রসিদ নম্বর বা কোড সমিতির মূল লেজারে পাওয়া যায়নি (ভুয়া বা অকার্যকর হতে পারে)।' };
    }
    var isVoided = String(matched.is_voided) === 'yes';
    var mem = (state.members || []).find(function(m) { return m.member_id === matched.member_id; });
    return {
      found: true,
      valid: !isVoided,
      voided: isVoided,
      tx: matched,
      code: matchedCode,
      member_name: mem ? mem.name : (matched.member_id === '__OTHER_MEMBER__' ? 'সমিতির সদস্য (প্রাইভেসি সুরক্ষিত)' : 'সমিতি অফিস')
    };
  }

  function openReceiptVerifierModal(state) {
    FS.UI.openModal('রসিদ নম্বর দিয়ে আসল-নকল যাচাই',
      '<div class="neo-inset muted" style="margin-bottom:10px;font-size:12px;">ডিজিটাল রসিদের নম্বর (যেমন: TX_...) অথবা QR-এর নিচের যাচাই কোড (যেমন: VRF-...) দিয়ে তাৎক্ষণিক যাচাই করুন।</div>' +
      '<div class="row-gap" style="flex-wrap:nowrap;">' +
        '<input id="rv-inp" class="neo-input" style="flex:1;" placeholder="TX_... বা VRF-..." />' +
        '<button id="btn-rv-go" class="btn btn-coral">যাচাই</button>' +
      '</div>' +
      '<div id="rv-out" style="margin-top:12px;"></div>',
      function() {
        function doVerify() {
          var res = verifyReceiptInState(state, document.getElementById('rv-inp').value);
          var out = document.getElementById('rv-out');
          if (!res.found) {
            out.innerHTML = '<div class="neo-inset" style="border-left:4px solid var(--accent);color:var(--accent);font-weight:700;">✕ ' + FS.esc(res.error || res.message) + '</div>';
            return;
          }
          var tx = res.tx;
          out.innerHTML =
            '<div class="neo-inset" style="border-left:4px solid ' + (res.valid ? '#10B981' : '#DC2626') + ';font-size:12.5px;">' +
              '<div class="row-between" style="margin-bottom:6px;">' +
                '<strong style="color:' + (res.valid ? 'var(--accent-green)' : 'var(--accent)') + ';">' + (res.valid ? '✓ আসল ও বৈধ রসিদ' : '✕ বাতিলকৃত (Void) রসিদ') + '</strong>' +
                '<span class="badge">' + FS.esc(res.code || '-') + '</span>' +
              '</div>' +
              '<div class="home-hub-line"><span class="muted">রসিদ নং</span><strong>' + FS.esc(tx.tx_id) + '</strong></div>' +
              '<div class="home-hub-line"><span class="muted">সদস্য / খাত</span><strong>' + FS.esc(res.member_name) + '</strong></div>' +
              '<div class="home-hub-line"><span class="muted">ধরন ও পরিমাণ</span><strong style="color:var(--accent-blue);">' + FS.esc(FS.TX_TYPE_LABELS[tx.type] || tx.type) + ' • ' + FS.taka(tx.amount) + '</strong></div>' +
              '<div class="home-hub-line"><span class="muted">তারিখ ও মাধ্যম</span><strong>' + FS.formatDateBn(tx.created_at) + ' • ' + FS.esc(FS.WALLET_LABELS[tx.account_type] || tx.account_type) + '</strong></div>' +
            '</div>';
        }
        document.getElementById('btn-rv-go').onclick = doVerify;
        document.getElementById('rv-inp').onkeydown = function(e) { if (e.key === 'Enter') doVerify(); };
      }
    );
  }

  /* ==================== 3. OFFLINE LOAN EMI & SAVINGS GOAL CALCULATOR ==================== */
  function computeLoanEmi(principal, ratePct, months) {
    var p = Math.max(0, Number(principal || 0));
    var r = Math.max(0, Number(ratePct || 0));
    var n = Math.max(1, Math.round(Number(months || 1)));
    var totalProfit = Math.round(p * (r / 100));
    var totalPayable = Math.round(p + totalProfit);
    var emi = Math.round(totalPayable / n);
    return { principal: p, profitRate: r, emiCount: n, totalProfit: totalProfit, totalPayable: totalPayable, monthlyEmi: emi };
  }

  function openLoanCalculatorModal(state) {
    var defInst = Number((state && state.settings && state.settings.installment_amount) || 500);
    var unitVal = Number((state && state.settings && state.settings.share_unit_value) || 100000);
    FS.UI.openModal('ঋণ ও সঞ্চয় ক্যালকুলেটর (অফলাইন)',
      '<div class="neo-inset" style="margin-bottom:12px;">' +
        '<strong style="display:block;margin-bottom:6px;">১. ঋণ ও মাসিক কিস্তি (EMI) হিসাব</strong>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">ঋণের আসল (৳)</label><input id="lc-prin" type="number" class="neo-input" value="20000" /></div>' +
          '<div><label class="field-lbl">মুনাফার হার (%)</label><input id="lc-rate" type="number" class="neo-input" value="10" /></div>' +
        '</div>' +
        '<label class="field-lbl">কিস্তির সংখ্যা (মাস)</label><input id="lc-emi" type="number" class="neo-input" value="10" />' +
        '<div id="lc-res" class="pay-sim-box" style="margin-top:8px;"></div>' +
      '</div>' +
      '<div class="neo-inset">' +
        '<strong style="display:block;margin-bottom:6px;">২. সঞ্চয় লক্ষ্য ক্যালকুলেটর</strong>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">মাসিক কিস্তি (৳)</label><input id="sc-mo" type="number" class="neo-input" value="' + defInst + '" /></div>' +
          '<div><label class="field-lbl">মোট মাস</label><input id="sc-cnt" type="number" class="neo-input" value="12" /></div>' +
        '</div>' +
        '<div id="sc-res" class="pay-sim-box" style="margin-top:8px;"></div>' +
      '</div>',
      function() {
        function recalc() {
          var l = computeLoanEmi(document.getElementById('lc-prin').value, document.getElementById('lc-rate').value, document.getElementById('lc-emi').value);
          document.getElementById('lc-res').innerHTML =
            '<div class="row-between"><span>মোট মুনাফা:</span><strong>' + FS.taka(l.totalProfit) + '</strong></div>' +
            '<div class="row-between"><span>মোট পরিশোধযোগ্য:</span><strong>' + FS.taka(l.totalPayable) + '</strong></div>' +
            '<div class="row-between" style="margin-top:3px;"><span>প্রতি কিস্তি (EMI):</span><strong style="color:var(--accent);font-size:15px;">' + FS.taka(l.monthlyEmi) + '</strong></div>';
          var mAmt = Math.max(0, Number(document.getElementById('sc-mo').value || 0));
          var mCnt = Math.max(1, Number(document.getElementById('sc-cnt').value || 1));
          var totSav = Math.round(mAmt * mCnt);
          var estSh = unitVal > 0 ? Number((totSav / unitVal).toFixed(2)) : 0;
          document.getElementById('sc-res').innerHTML =
            '<div class="row-between"><span>' + FS.toBn(mCnt) + ' মাসে মোট সঞ্চয়:</span><strong style="color:var(--accent-green);font-size:15px;">' + FS.taka(totSav) + '</strong></div>' +
            '<div class="row-between"><span>আনুমানিক শেয়ার (প্রতি ' + FS.taka(unitVal) + '):</span><strong>' + FS.toBn(estSh) + ' শেয়ার</strong></div>';
        }
        ['lc-prin', 'lc-rate', 'lc-emi', 'sc-mo', 'sc-cnt'].forEach(function(id) {
          var el = document.getElementById(id);
          if (el) el.oninput = recalc;
        });
        recalc();
      }
    );
  }

  FS._DayTools = {
    getUpcomingMeeting: getUpcomingMeeting,
    summarizeRsvps: summarizeRsvps,
    renderUpcomingMeetingHomeCard: renderUpcomingMeetingHomeCard,
    bindUpcomingMeetingHomeCard: bindUpcomingMeetingHomeCard,
    openMeetingDetailsModal: openMeetingDetailsModal,
    openAbsenceReasonModal: openAbsenceReasonModal,
    verifyReceiptInState: verifyReceiptInState,
    openReceiptVerifierModal: openReceiptVerifierModal,
    computeLoanEmi: computeLoanEmi,
    openLoanCalculatorModal: openLoanCalculatorModal
  };
})(window);
