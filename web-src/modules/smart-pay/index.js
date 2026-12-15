(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  var BN_MO_NAMES = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];

  function ymToIdx(ym) {
    var p = FS.normalizePeriod(ym || FS.curPeriod()).split('-');
    return (Number(p[0]) || 2026) * 12 + ((Number(p[1]) || 1) - 1);
  }

  function idxToYm(idx) {
    var y = Math.floor(idx / 12);
    var m = (idx % 12) + 1;
    return y + '-' + String(m).padStart(2, '0');
  }

  function prettyYmBn(ym) {
    var p = FS.normalizePeriod(ym || '').split('-');
    var y = Number(p[0] || 0), m = Number(p[1] || 0);
    if (!y || m < 1 || m > 12) return FS.toBn(ym || '');
    return BN_MO_NAMES[m - 1] + ' ' + FS.toBn(y);
  }

  function formatMonthRangeBn(startIdx, endIdx) {
    if (startIdx > endIdx) return prettyYmBn(idxToYm(startIdx));
    if (startIdx === endIdx) return prettyYmBn(idxToYm(startIdx));
    var sy = Math.floor(startIdx / 12), sm = (startIdx % 12);
    var ey = Math.floor(endIdx / 12), em = (endIdx % 12);
    if (sy === ey) return BN_MO_NAMES[sm] + '–' + BN_MO_NAMES[em] + ' ' + FS.toBn(sy);
    return BN_MO_NAMES[sm] + ' ' + FS.toBn(sy) + ' – ' + BN_MO_NAMES[em] + ' ' + FS.toBn(ey);
  }

  function parseMemberConfig(member) {
    var cfg = {};
    try { cfg = JSON.parse(String((member && member.config_json) || '{}')); } catch (e) {}
    return {
      legacy_deposit: Math.max(0, Number(cfg.legacy_deposit || 0)),
      initial_onetime: Math.max(0, Number(cfg.initial_onetime || 0)),
      start_month: cfg.start_month ? FS.normalizePeriod(cfg.start_month) : '',
      monthly_rate: Number(cfg.monthly_rate || 0),
      rate_history: Array.isArray(cfg.rate_history) ? cfg.rate_history : []
    };
  }

  FS.SmartPay = {
    parseConfig: parseMemberConfig,

    getRateForMonth: function(state, member, ym) {
      if (member && member.shares !== undefined && member.shares !== '' && Number(member.shares) === 0) return 0;
      var cfg = parseMemberConfig(member);
      var target = FS.normalizePeriod(ym || FS.curPeriod());
      var hist = cfg.rate_history.slice().sort(function(a, b) {
        return String(a.from || '').localeCompare(String(b.from || ''));
      });
      var chosen = 0;
      hist.forEach(function(h) {
        if (FS.normalizePeriod(h.from) <= target && Number(h.rate) > 0) {
          chosen = Number(h.rate);
        }
      });
      if (chosen > 0) return chosen;
      if (cfg.monthly_rate > 0) return cfg.monthly_rate;
      var defInst = Number((state.settings || {}).installment_amount || 500);
      return Math.max(1, Number((member && member.shares) || 1)) * defInst;
    },

    prettyYmBn: prettyYmBn,

    computeMemberStatus: function(state, member, upToYm) {
      if (!member) {
        return {
          startMonth: FS.curPeriod(), monthsElapsed: 0, currentRate: 0,
          initialDepositRequired: 0, initialDepositPaid: 0, initialShortfall: 0,
          totalPrincipal: 0, legacyDeposit: 0, onetimeCapital: 0, netInstallmentPaid: 0,
          dueMonths: 0, dueAmount: 0, advanceMonths: 0, advanceAmount: 0,
          partialBalanceAmount: 0, remainingToCompletePartial: 0,
          completedMonthsCount: 0, nextUnpaidIdx: ymToIdx(FS.curPeriod()),
          paidThroughLabel: 'এখনো পরিশোধ হয়নি', effectiveShares: 1
        };
      }
      var cfg = parseMemberConfig(member);
      var st = state.settings || {};
      var targetYm = FS.normalizePeriod(upToYm || FS.curPeriod());
      var targetIdx = ymToIdx(targetYm);
      var currentRate = FS.SmartPay.getRateForMonth(state, member, targetYm);
      var shares = (member.shares !== undefined && member.shares !== '') ? Math.max(0, Number(member.shares)) : 1;
      if (shares === 0) {
        return {
          isManagerOnly: true,
          startMonth: (st.start_month ? FS.normalizePeriod(st.start_month) : FS.curPeriod()),
          monthsElapsed: 0, currentRate: 0,
          initialDepositRequired: 0, initialDepositPaid: 0, initialShortfall: 0,
          legacyDeposit: 0, onetimeCapital: 0, monthlyPoolPaid: 0, netInstallmentPaid: 0,
          totalPrincipal: 0, expectedTotal: 0, dueMonths: 0, dueAmount: 0,
          advanceMonths: 0, advanceAmount: 0, partialBalanceAmount: 0,
          remainingToCompletePartial: 0, completedMonthsCount: 0,
          nextUnpaidIdx: ymToIdx(FS.curPeriod()),
          paidThroughLabel: 'শুধু ম্যানেজার (০ শেয়ার — কিস্তিমুক্ত)', effectiveShares: 0
        };
      }

      // Initial Deposit requirement: member override OR (shares * somity initial_deposit_per_share)
      var somInitPerShare = Math.max(0, Number(st.initial_deposit_per_share || 0));
      var initialDepositRequired = cfg.initial_onetime > 0 ? cfg.initial_onetime : (shares * somInitPerShare);

      var ledger = (state.ledger || []).filter(function(t) {
        return t.member_id === member.member_id && String(t.is_voided) !== 'yes';
      });

      var monthlyPoolPaid = 0;
      var onetimeCapital = 0;
      var withdrawn = 0;
      var earliestTxYm = '';

      ledger.forEach(function(t) {
        var amt = Number(t.amount || 0);
        if (t.type === 'installment' || t.type === 'deposit') {
          monthlyPoolPaid += amt;
          var tp = FS.normalizePeriod(t.period);
          if (tp && (!earliestTxYm || tp < earliestTxYm)) earliestTxYm = tp;
        } else if (t.type === 'onetime_capital' || t.type === 'dividend_reinvest') {
          onetimeCapital += amt;
        } else if (t.type === 'withdraw') {
          withdrawn += amt;
        }
      });

      // Start Month precedence: Member override -> Somity start_month -> earliest ledger tx -> current month
      var startYm = cfg.start_month || (st.start_month ? FS.normalizePeriod(st.start_month) : '') || earliestTxYm || targetYm;
      var startIdx = ymToIdx(startYm);
      if (startIdx > targetIdx) startIdx = targetIdx;

      // Sum expected monthly installments across rate history from startMonth..targetMonth
      var expectedTotal = 0;
      var monthsElapsed = (targetIdx - startIdx) + 1;
      for (var i = startIdx; i <= targetIdx; i++) {
        expectedTotal += FS.SmartPay.getRateForMonth(state, member, idxToYm(i));
      }

      // Gross deposit pool reconciles Initial Deposit FIRST (supports paying initial deposit upfront OR later!)
      var grossDeposit = Math.max(0, cfg.legacy_deposit + monthlyPoolPaid + onetimeCapital - withdrawn);
      var initialDepositPaid = Math.min(grossDeposit, initialDepositRequired);
      var initialShortfall = Math.max(0, initialDepositRequired - grossDeposit);
      var netInstallmentPaid = Math.max(0, grossDeposit - initialDepositRequired);

      var diff = netInstallmentPaid - expectedTotal;
      var dueAmount = 0;
      var advanceAmount = 0;
      if (initialShortfall > 0) {
        dueAmount = initialShortfall + expectedTotal;
      } else if (diff < 0) {
        dueAmount = Math.abs(diff);
      } else if (diff > 0) {
        advanceAmount = diff;
      }

      // Walk month-by-month across rate history to find EXACT paid-through month + partial remainder!
      var rem = netInstallmentPaid;
      var scanIdx = startIdx;
      var completedMonthsCount = 0;
      var guard = 0;
      while (rem > 0 && guard < 360) {
        var mr = FS.SmartPay.getRateForMonth(state, member, idxToYm(scanIdx));
        if (mr <= 0) break;
        if (rem >= mr) {
          rem -= mr;
          scanIdx++;
          completedMonthsCount++;
        } else {
          break;
        }
        guard++;
      }

      var nextUnpaidIdx = scanIdx;
      var partialBalanceAmount = Math.round(rem);
      var nextRate = FS.SmartPay.getRateForMonth(state, member, idxToYm(nextUnpaidIdx)) || currentRate;
      var remainingToCompletePartial = partialBalanceAmount > 0 ? Math.max(0, Math.round(nextRate - partialBalanceAmount)) : 0;

      var paidThroughLabel = completedMonthsCount > 0
        ? formatMonthRangeBn(startIdx, startIdx + completedMonthsCount - 1)
        : (initialDepositPaid > 0 && initialShortfall === 0 ? 'প্রাথমিক জমা পরিশোধিত' : 'এখনো মাস পূর্ণ হয়নি');

      var dueMonths = currentRate > 0 ? Math.round((dueAmount / currentRate) * 10) / 10 : 0;
      var advanceMonths = currentRate > 0 ? Math.floor(advanceAmount / currentRate) : 0;

      var effectiveShares = shares;
      if (st.auto_decimal_shares) {
        var unitVal = Math.max(10, Number(st.share_unit_value || st.installment_amount || 100000));
        effectiveShares = Number((grossDeposit / unitVal).toFixed(4));
      }

      return {
        startMonth: startYm,
        monthsElapsed: monthsElapsed,
        currentRate: currentRate,
        initialDepositRequired: Math.round(initialDepositRequired),
        initialDepositPaid: Math.round(initialDepositPaid),
        initialShortfall: Math.round(initialShortfall),
        legacyDeposit: cfg.legacy_deposit,
        onetimeCapital: onetimeCapital,
        monthlyPoolPaid: monthlyPoolPaid,
        netInstallmentPaid: Math.round(netInstallmentPaid),
        totalPrincipal: Math.round(grossDeposit),
        expectedTotal: Math.round(expectedTotal),
        dueAmount: Math.round(dueAmount),
        dueMonths: dueMonths,
        advanceAmount: Math.round(advanceAmount),
        advanceMonths: advanceMonths,
        partialBalanceAmount: partialBalanceAmount,
        remainingToCompletePartial: remainingToCompletePartial,
        completedMonthsCount: completedMonthsCount,
        nextUnpaidIdx: nextUnpaidIdx,
        paidThroughLabel: paidThroughLabel,
        effectiveShares: effectiveShares
      };
    },

    simulatePayment: function(state, member, amount) {
      var amt = Math.max(0, Math.round(Number(amount || 0)));
      var st = FS.SmartPay.computeMemberStatus(state, member);
      var rate = Math.max(1, st.currentRate || 500);
      if (amt <= 0) return 'টাকার অঙ্ক লিখলে কোন মাসের কিস্তি, বকেয়া ও অগ্রিমের পূর্ণ হিসাব দেখাবে।';

      var parts = [];
      // 1. Reconcile initial deposit shortfall FIRST
      var initCov = Math.min(amt, st.initialShortfall);
      var remInit = Math.max(0, st.initialShortfall - initCov);
      var amtForInst = Math.max(0, amt - initCov);
      if (initCov > 0) {
        parts.push('প্রাথমিক জমায় যুক্ত: ' + FS.taka(initCov) + (remInit > 0 ? (' (আরও বাকি ' + FS.taka(remInit) + ')') : ' (সম্পূর্ণ ✓)'));
      }

      // 2. Walk rate history from nextUnpaidIdx combining previous partial credit + incoming installment money
      var prevPartial = st.partialBalanceAmount || 0;
      var pool = prevPartial + amtForInst;
      var scanIdx = st.nextUnpaidIdx;
      var completed = 0;
      var guard = 0;
      while (pool > 0 && guard < 360) {
        var stepR = FS.SmartPay.getRateForMonth(state, member, idxToYm(scanIdx)) || rate;
        if (stepR <= 0) break;
        if (pool >= stepR) {
          pool -= stepR;
          scanIdx++;
          completed++;
        } else {
          break;
        }
        guard++;
      }
      var newPartial = Math.round(pool);
      var nextStepRate = FS.SmartPay.getRateForMonth(state, member, idxToYm(scanIdx)) || rate;
      var needForNext = newPartial > 0 ? Math.max(0, Math.round(nextStepRate - newPartial)) : 0;

      if (completed > 0) {
        var rangeTxt = formatMonthRangeBn(st.nextUnpaidIdx, st.nextUnpaidIdx + completed - 1);
        parts.push('পরিশোধিত মাস: ' + rangeTxt + ' (' + FS.toBn(completed) + ' মাস)');
      }
      if (newPartial > 0) {
        parts.push(prettyYmBn(idxToYm(scanIdx)) + '-এ আংশিক ' + FS.taka(newPartial) + ' (মাস পূরণে বাকি ' + FS.taka(needForNext) + ')');
      }

      var remDue = Math.max(0, st.dueAmount - amt);
      var advAdded = Math.max(0, amt - st.dueAmount);
      if (remDue > 0) {
        parts.push('মোট বকেয়া থাকবে: ' + FS.taka(remDue));
      } else if (advAdded > 0) {
        var advM = Math.floor(advAdded / rate);
        parts.push('মোট অগ্রিম: ' + FS.taka(advAdded) + (advM > 0 ? (' (' + FS.toBn(advM) + ' মাস)') : ''));
      } else {
        parts.push('হিসাব সম্পূর্ণ হালনাগাদ ✓');
      }
      return parts.join(' • ');
    },

    getHighDueList: function(state) {
      var active = (state.members || []).filter(function(m) { return m.status === 'active'; });
      return active.map(function(m) {
        var st = FS.SmartPay.computeMemberStatus(state, m);
        return { member: m, status: st };
      }).filter(function(x) { return x.status.dueAmount > 0; })
        .sort(function(a, b) { return b.status.dueAmount - a.status.dueAmount; });
    },

    /* ==================== 1. MEMBER SELF PAYMENT REQUEST MODAL ==================== */
    openSelfPayModal: function(state) {
      var session = FS.Auth.getSession();
      var uid = session && session.user ? session.user.user_id : '';
      var myMem = (state.members || []).find(function(m) { return m.user_id === uid && m.status === 'active'; });
      if (!myMem) return FS.UI.toast('আপনার সক্রিয় সদস্য প্রোফাইল পাওয়া যায়নি');

      var myStatus = FS.SmartPay.computeMemberStatus(state, myMem);
      var channels = (state.payment_channels || []).filter(function(c) { return c.status !== 'disabled'; });
      var myReqs = (state.payment_requests || []).filter(function(r) { return r.user_id === uid; }).slice().reverse().slice(0, 6);
      var screenshotData = '';

      var channelsHtml = channels.length ? channels.map(function(ch) {
        return '<div class="pay-channel-card row-between">' +
          '<div>' +
            '<strong>' + FS.esc(ch.title) + '</strong> <span class="badge">' + FS.esc(ch.account_type || ch.category) + '</span>' +
            '<div style="font-weight:700;font-size:14px;color:var(--accent-blue);margin-top:2px;">' + FS.esc(ch.account_no) + '</div>' +
            (ch.holder_name ? '<div class="muted">' + FS.esc(ch.holder_name) + (ch.branch ? ' • ' + FS.esc(ch.branch) : '') + (ch.routing_no ? ' • Routing: ' + FS.esc(ch.routing_no) : '') + '</div>' : '') +
          '</div>' +
          '<button type="button" class="btn btn-sm btn-gold" data-copy-acc="' + FS.esc(ch.account_no) + '">কপি</button>' +
        '</div>';
      }).join('') : '<div class="neo-inset muted">সমিতির অ্যাডমিন এখনো বিকাশ/ব্যাংক নম্বর যুক্ত করেননি। নিচে "সেম-ব্যাংক রিকোয়েস্ট" পাঠাতে পারেন।</div>';

      var reqsHtml = myReqs.length ? (
        '<div style="margin-top:14px;"><div class="field-lbl">আমার সাম্প্রতিক রিকোয়েস্ট (' + FS.toBn(myReqs.length) + ')</div>' +
        myReqs.map(function(r) {
          var bCls = r.status === 'approved' ? 'badge-green' : ((r.status === 'rejected' || r.status === 'cancelled') ? 'badge-coral' : 'badge-blue');
          var bLbl = r.status === 'approved' ? 'অনুমোদিত ✓' : (r.status === 'cancelled' ? 'বাতিলকৃত' : (r.status === 'rejected' ? 'বাতিল' : 'পেন্ডিং'));
          return '<div class="neo-inset row-between" style="margin-bottom:6px;font-size:12px;gap:6px;">' +
            '<div><strong>' + FS.taka(r.amount) + '</strong> (' + FS.esc(FS.WALLET_LABELS[r.method] || r.method) + ')' +
            '<div class="muted">' + FS.formatDateBn(r.created_at) + (r.trx_id ? ' • Trx: ' + FS.esc(r.trx_id) : '') + (r.admin_note ? ' • ' + FS.esc(r.admin_note) : '') + '</div></div>' +
            '<div class="row-gap" style="gap:5px;">' +
              '<span class="badge ' + bCls + '">' + bLbl + '</span>' +
              (r.status === 'pending' ? '<button type="button" class="btn btn-sm btn-danger" style="padding:3px 7px;font-size:11px;" data-sp-cancel="' + FS.esc(r.req_id) + '">বাতিল</button>' : '') +
            '</div>' +
          '</div>';
        }).join('') + '</div>'
      ) : '';

      var defAmt = myStatus.dueAmount > 0 ? Math.min(myStatus.dueAmount, myStatus.currentRate) : myStatus.currentRate;

      FS.UI.openModal('সেল্ফ পেমেন্ট রিকোয়েস্ট পাঠান',
        '<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
          '<div class="row-between"><span>শুরুর মাস ও হার:</span><strong>' + FS.esc(prettyYmBn(myStatus.startMonth)) + ' • ' + FS.taka(myStatus.currentRate) + '/মাস</strong></div>' +
          (myStatus.initialDepositRequired > 0
            ? '<div class="row-between" style="margin-top:3px;"><span>প্রাথমিক জমা:</span><strong>' + FS.taka(myStatus.initialDepositPaid) + ' / ' + FS.taka(myStatus.initialDepositRequired) + (myStatus.initialShortfall > 0 ? (' (বাকি ' + FS.taka(myStatus.initialShortfall) + ')') : ' ✓') + '</strong></div>'
            : '') +
          '<div class="row-between" style="margin-top:3px;"><span>পরিশোধিত মাস:</span><strong>' + FS.esc(myStatus.paidThroughLabel) + '</strong></div>' +
          '<div class="row-between" style="margin-top:3px;"><span>বকেয়া / অগ্রিম:</span><strong style="color:' + (myStatus.dueAmount > 0 ? 'var(--accent)' : 'var(--accent-green)') + ';">' +
            (myStatus.dueAmount > 0 ? ('বকেয়া ' + FS.taka(myStatus.dueAmount) + ' (' + FS.toBn(myStatus.dueMonths) + ' মাস)') : (myStatus.advanceAmount > 0 ? ('অগ্রিম ' + FS.taka(myStatus.advanceAmount) + ' (' + FS.toBn(myStatus.advanceMonths) + ' মাস)') : 'হালনাগাদ ✓')) +
          '</strong></div>' +
          (myStatus.partialBalanceAmount > 0 ? '<div class="muted" style="margin-top:3px;">আংশিক জমা: ' + FS.taka(myStatus.partialBalanceAmount) + ' (মাস পূরণে আরও ' + FS.taka(myStatus.remainingToCompletePartial) + ' বাকি)</div>' : '') +
        '</div>' +
        '<div class="row-between"><label class="field-lbl" style="margin:0;">সমিতির পেমেন্ট নম্বরসমূহ</label><button type="button" id="btn-same-bank-open" class="btn btn-sm">+ সেম-ব্যাংক চান?</button></div>' +
        '<div style="margin-top:6px;">' + channelsHtml + '</div>' +
        '<div id="same-bank-box" class="neo-inset hidden" style="margin-top:8px;">' +
          '<label class="field-lbl" style="margin-top:0;">আপনার পছন্দের ব্যাংকের নাম লিখুন</label>' +
          '<input id="sb-bank-name" class="neo-input" placeholder="যেমন: ইসলামী ব্যাংক / ডাচ-বাংলা ব্যাংক" />' +
          '<button type="button" id="btn-sb-send" class="btn btn-sm btn-blue" style="width:100%;margin-top:8px;">সেম-ব্যাংক অনুরোধ পাঠান</button>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">জমার ধরন</label>' +
            '<select id="sp-type" class="neo-select">' +
              '<option value="installment">মাসিক কিস্তি</option>' +
              '<option value="onetime_capital">এককালীন মূলধন</option>' +
              '<option value="deposit">সাধারণ সঞ্চয়</option>' +
              '<option value="loan_repay">ঋণের কিস্তি</option>' +
            '</select></div>' +
          '<div><label class="field-lbl">মাধ্যম</label>' +
            '<select id="sp-method" class="neo-select">' + FS.UI.walletOptionsHtml('bkash', ['bkash', 'nagad', 'bank', 'cash']) + '</select></div>' +
        '</div>' +
        '<label class="field-lbl">টাকার পরিমাণ (৳)</label>' +
        '<input id="sp-amt" type="number" class="neo-input" value="' + defAmt + '" />' +
        '<div class="quick-pay-chips">' +
          '<button type="button" class="chip-btn" data-qchip="' + myStatus.currentRate + '">১ মাস (' + FS.taka(myStatus.currentRate) + ')</button>' +
          (myStatus.dueAmount > myStatus.currentRate ? '<button type="button" class="chip-btn" data-qchip="' + myStatus.dueAmount + '">সব বকেয়া (' + FS.taka(myStatus.dueAmount) + ')</button>' : '') +
          '<button type="button" class="chip-btn" data-qchip="' + (myStatus.currentRate * 2) + '">২ মাস (' + FS.taka(myStatus.currentRate * 2) + ')</button>' +
        '</div>' +
        '<div id="sp-sim-box" class="pay-sim-box"></div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">মাস / পিরিয়ড</label><input id="sp-period" type="month" class="neo-input" value="' + FS.curPeriod() + '" /></div>' +
          '<div><label class="field-lbl">TrxID / রেফারেন্স</label>' +
            '<div class="row-gap" style="gap:5px;flex-wrap:nowrap;">' +
              '<input id="sp-trx" class="neo-input" placeholder="TrxID" />' +
              '<button type="button" id="btn-paste-trx" class="btn btn-sm" style="padding:10px 9px;">পেস্ট</button>' +
            '</div></div>' +
        '</div>' +
        '<label class="field-lbl">পেমেন্ট স্ক্রিনশট (ঐচ্ছিক, অটো কমপ্রেস হবে)</label>' +
        '<input id="sp-shot" type="file" accept="image/*" class="neo-input" />' +
        '<img id="sp-shot-prev" class="screenshot-thumb hidden" alt="" />' +
        '<label class="field-lbl">নোট (ঐচ্ছিক)</label>' +
        '<input id="sp-note" class="neo-input" placeholder="প্রয়োজনে বাড়তি তথ্য লিখুন" />' +
        '<button id="btn-sp-submit" class="btn btn-coral" style="width:100%;margin-top:14px;">পেমেন্ট রিকোয়েস্ট পাঠান</button>' +
        reqsHtml,
        function(root) {
          function updSim() {
            var val = Number(document.getElementById('sp-amt').value || 0);
            var t = document.getElementById('sp-type').value;
            var box = document.getElementById('sp-sim-box');
            if (t === 'onetime_capital') {
              box.textContent = 'এককালীন মূলধন ' + FS.taka(val) + ' সরাসরি আপনার মূলধন ও শেয়ারে যুক্ত হবে (মাসিক কিস্তির সাথে সমন্বয় হবে না)।';
            } else {
              box.textContent = FS.SmartPay.simulatePayment(state, myMem, val);
            }
          }
          document.getElementById('sp-amt').oninput = updSim;
          document.getElementById('sp-type').onchange = updSim;
          updSim();

          root.querySelectorAll('[data-qchip]').forEach(function(b) {
            b.onclick = function() {
              document.getElementById('sp-amt').value = b.getAttribute('data-qchip');
              updSim();
            };
          });
          root.querySelectorAll('[data-sp-cancel]').forEach(function(b) {
            b.onclick = function() {
              var rid = b.getAttribute('data-sp-cancel');
              FS.UI.confirmModal('রিকোয়েস্ট বাতিল', 'আপনি কি আপনার এই পেন্ডিং পেমেন্ট রিকোয়েস্টটি বাতিল করতে চান?', 'হ্যাঁ, বাতিল করুন', async function() {
                var r = await FS.Api.call('pay_req_cancel', { somity_id: FS.App.activeSomityId, req_id: rid });
                FS.UI.toast(r.ok ? r.message : (r.error || 'বাতিল করতে ব্যর্থ'));
                if (r.ok) FS.App.refreshActive(true);
              }, true);
            };
          });
          root.querySelectorAll('[data-copy-acc]').forEach(function(b) {
            b.onclick = function() {
              var num = b.getAttribute('data-copy-acc');
              if (navigator.clipboard) navigator.clipboard.writeText(num).then(function() { FS.UI.toast('নম্বর কপি হয়েছে: ' + num); });
              else FS.UI.toast('নম্বর: ' + num);
            };
          });

          document.getElementById('btn-same-bank-open').onclick = function() {
            document.getElementById('same-bank-box').classList.toggle('hidden');
          };
          document.getElementById('btn-sb-send').onclick = async function() {
            var bn = document.getElementById('sb-bank-name').value.trim();
            if (!bn) return FS.UI.toast('ব্যাংকের নাম লিখুন');
            var r = await FS.Api.call('bank_req_submit', { somity_id: FS.App.activeSomityId, bank_name: bn });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) document.getElementById('same-bank-box').classList.add('hidden');
          };

          document.getElementById('btn-paste-trx').onclick = function() {
            if (navigator.clipboard && navigator.clipboard.readText) {
              navigator.clipboard.readText().then(function(txt) {
                document.getElementById('sp-trx').value = String(txt || '').trim().slice(0, 80);
                FS.UI.toast('TrxID পেস্ট হয়েছে');
              }).catch(function() { FS.UI.toast('ক্লিপবোর্ড পড়া যায়নি, হাতে পেস্ট করুন'); });
            }
          };

          document.getElementById('sp-shot').onchange = async function(e) {
            var f = e.target.files && e.target.files[0];
            if (!f) return;
            screenshotData = await FS.UI.compressImageFile(f, 340);
            var prev = document.getElementById('sp-shot-prev');
            prev.src = screenshotData;
            prev.classList.remove('hidden');
            FS.UI.toast('স্ক্রিনশট কমপ্রেস ও সংযুক্ত হয়েছে');
          };

          document.getElementById('btn-sp-submit').onclick = async function() {
            var amt = Number(document.getElementById('sp-amt').value || 0);
            if (amt <= 0) return FS.UI.toast('সঠিক টাকার অঙ্ক দিন');
            var btn = document.getElementById('btn-sp-submit');
            btn.disabled = true; btn.textContent = 'পাঠানো হচ্ছে...';
            var r = await FS.Api.call('pay_req_submit', {
              somity_id: FS.App.activeSomityId,
              amount: amt,
              method: document.getElementById('sp-method').value,
              tx_type: document.getElementById('sp-type').value,
              period: document.getElementById('sp-period').value || FS.curPeriod(),
              trx_id: document.getElementById('sp-trx').value.trim(),
              screenshot_url: screenshotData,
              note: document.getElementById('sp-note').value.trim()
            });
            btn.disabled = false; btn.textContent = 'পেমেন্ট রিকোয়েস্ট পাঠান';
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
      );
    },

    /* ==================== 2. ADMIN PENDING PAYMENT REQUESTS APPROVAL QUEUE ==================== */
    openAdminPayRequestsModal: function(state) {
      var all = (state.payment_requests || []).slice().reverse();
      var pending = all.filter(function(r) { return r.status === 'pending'; });
      var processed = all.filter(function(r) { return r.status !== 'pending'; }).slice(0, 12);

      var pendHtml = pending.length ? pending.map(function(r) {
        return '<div class="neo-card" style="border:1.5px solid rgba(250,82,56,0.35);">' +
          '<div class="row-between">' +
            '<div><strong>' + FS.esc(r.member_name) + ' <span class="muted">#' + FS.esc(FS.padMemberNo(r.member_no)) + '</span></strong>' +
            '<div class="muted">' + FS.esc(FS.TX_TYPE_LABELS[r.tx_type] || r.tx_type) + ' • ' + FS.toBn(r.period) + ' • ' + FS.esc(FS.WALLET_LABELS[r.method] || r.method) + '</div></div>' +
            '<strong style="font-size:16px;color:var(--accent-green);">' + FS.taka(r.amount) + '</strong>' +
          '</div>' +
          (r.trx_id ? '<div class="neo-inset" style="margin-top:6px;padding:7px 10px;font-size:12px;">TrxID: <strong>' + FS.esc(r.trx_id) + '</strong></div>' : '') +
          (r.note ? '<div class="muted" style="margin-top:4px;">নোট: ' + FS.esc(r.note) + '</div>' : '') +
          (r.screenshot_url ? '<div style="text-align:center;"><img src="' + FS.esc(r.screenshot_url) + '" class="screenshot-thumb" alt="স্ক্রিনশট" /></div>' : '') +
          '<div class="grid-2" style="margin-top:10px;">' +
            '<button class="btn btn-sm btn-green" data-pr-act="approve" data-pr-id="' + FS.esc(r.req_id) + '">✓ অনুমোদন (লেজারে যোগ)</button>' +
            '<button class="btn btn-sm btn-danger" data-pr-act="reject" data-pr-id="' + FS.esc(r.req_id) + '">✕ বাতিল</button>' +
          '</div>' +
        '</div>';
      }).join('') : '<div class="neo-inset muted-center">কোনো পেন্ডিং পেমেন্ট রিকোয়েস্ট নেই ✓</div>';

      var histHtml = processed.length ? (
        '<div class="field-lbl" style="margin-top:14px;">সাম্প্রতিক প্রসেসকৃত রিকোয়েস্ট</div>' +
        processed.map(function(r) {
          return '<div class="neo-inset row-between" style="margin-bottom:6px;font-size:12px;">' +
            '<div><strong>' + FS.esc(r.member_name) + '</strong> • ' + FS.taka(r.amount) +
            '<div class="muted">' + FS.formatDateBn(r.updated_at || r.created_at) + ' • ' + FS.esc(r.reviewed_by || '') + '</div></div>' +
            '<span class="badge ' + (r.status === 'approved' ? 'badge-green' : 'badge-coral') + '">' + (r.status === 'approved' ? 'অনুমোদিত' : 'বাতিল') + '</span>' +
          '</div>';
        }).join('')
      ) : '';

      FS.UI.openModal('সেল্ফ পেমেন্ট রিকোয়েস্ট অনুমোদন (' + FS.toBn(pending.length) + ' পেন্ডিং)',
        pendHtml + histHtml,
        function(root) {
          root.querySelectorAll('[data-pr-act]').forEach(function(btn) {
            btn.onclick = async function() {
              var act = btn.getAttribute('data-pr-act');
              var id = btn.getAttribute('data-pr-id');
              btn.disabled = true;
              var res = await FS.Api.call('pay_req_review', {
                somity_id: FS.App.activeSomityId,
                req_id: id,
                decision: act,
                admin_note: act === 'approve' ? 'যাচাইকৃত ও অনুমোদিত' : 'TrxID/তথ্য মেলেনি'
              });
              FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
              if (res.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
              else btn.disabled = false;
            };
          });
        }
      );
    },

    /* ==================== 3. ADMIN PAYMENT CHANNELS & SAME-BANK REQUESTS ==================== */
    openAdminPayChannelsModal: function(state) {
      var channels = state.payment_channels || [];
      var bankReqs = (state.bank_requests || []).filter(function(b) { return b.status === 'pending'; });

      var chHtml = channels.length ? channels.map(function(c) {
        return '<div class="pay-channel-card row-between">' +
          '<div><strong>' + FS.esc(c.title) + '</strong> <span class="badge">' + FS.esc(c.category) + '</span>' +
          '<div class="muted">' + FS.esc(c.account_no) + (c.holder_name ? ' • ' + FS.esc(c.holder_name) : '') + '</div></div>' +
          '<button class="btn btn-sm btn-danger" data-del-ch="' + FS.esc(c.channel_id) + '">মুছুন</button>' +
        '</div>';
      }).join('') : '<div class="neo-inset muted-center">এখনো কোনো পেমেন্ট চ্যানেল যোগ করা হয়নি।</div>';

      var brHtml = bankReqs.length ? (
        '<div class="field-lbl" style="margin-top:12px;">সদস্যদের সেম-ব্যাংক অনুরোধ (' + FS.toBn(bankReqs.length) + ')</div>' +
        bankReqs.map(function(b) {
          return '<div class="neo-inset row-between" style="margin-bottom:6px;font-size:12px;">' +
            '<div><strong>' + FS.esc(b.bank_name) + '</strong><div class="muted">অনুরোধকারী: ' + FS.esc(b.member_name) + '</div></div>' +
            '<button class="btn btn-sm btn-green" data-br-done="' + FS.esc(b.breq_id) + '">সম্পন্ন</button>' +
          '</div>';
        }).join('')
      ) : '';

      FS.UI.openModal('সমিতির পেমেন্ট চ্যানেল (বিকাশ / নগদ / ব্যাংক)',
        chHtml + brHtml +
        '<hr style="border:none;border-top:1px solid rgba(148,163,184,0.25);margin:14px 0;" />' +
        '<div style="font-weight:700;margin-bottom:6px;">নতুন চ্যানেল যোগ করুন</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">ধরন</label><select id="pc-cat" class="neo-select"><option value="MOBILE">মোবাইল ব্যাংকিং</option><option value="BANK">ব্যাংক অ্যাকাউন্ট</option></select></div>' +
          '<div><label class="field-lbl">নাম *</label><input id="pc-title" class="neo-input" placeholder="bKash / ইসলামী ব্যাংক" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">অ্যাকাউন্ট / মোবাইল নং *</label><input id="pc-acc" class="neo-input" placeholder="01XXXXXXXXX / A/C No" /></div>' +
          '<div><label class="field-lbl">অ্যাকাউন্ট টাইপ</label><input id="pc-type" class="neo-input" value="Personal (Send Money)" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">অ্যাকাউন্ট হোল্ডার</label><input id="pc-holder" class="neo-input" placeholder="সমিতি / কোষাধ্যক্ষের নাম" /></div>' +
          '<div><label class="field-lbl">শাখা / রাউটিং (ঐচ্ছিক)</label><input id="pc-branch" class="neo-input" placeholder="শাখার নাম" /></div>' +
        '</div>' +
        '<button id="btn-pc-save" class="btn btn-coral" style="width:100%;margin-top:12px;">চ্যানেল সেভ করুন</button>',
        function(root) {
          document.getElementById('btn-pc-save').onclick = async function() {
            var r = await FS.Api.call('pay_channel_save', {
              somity_id: FS.App.activeSomityId,
              category: document.getElementById('pc-cat').value,
              title: document.getElementById('pc-title').value.trim(),
              account_no: document.getElementById('pc-acc').value.trim(),
              account_type: document.getElementById('pc-type').value.trim(),
              holder_name: document.getElementById('pc-holder').value.trim(),
              branch: document.getElementById('pc-branch').value.trim()
            });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
          root.querySelectorAll('[data-del-ch]').forEach(function(b) {
            b.onclick = async function() {
              var r = await FS.Api.call('pay_channel_delete', { somity_id: FS.App.activeSomityId, channel_id: b.getAttribute('data-del-ch') });
              FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            };
          });
          root.querySelectorAll('[data-br-done]').forEach(function(b) {
            b.onclick = async function() {
              var r = await FS.Api.call('bank_req_review', { somity_id: FS.App.activeSomityId, breq_id: b.getAttribute('data-br-done'), status: 'fulfilled' });
              FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            };
          });
        }
      );
    },

    /* ==================== 4. MEMBER LEGACY DEPOSIT & EFFECTIVE-MONTH RATE HISTORY ==================== */
    openRateHistoryModal: function(state, memberId) {
      var m = (state.members || []).find(function(x) { return x.member_id === memberId; });
      if (!m) return;
      var cfg = parseMemberConfig(m);
      var st = FS.SmartPay.computeMemberStatus(state, m);

      var histHtml = cfg.rate_history.length ? cfg.rate_history.map(function(h) {
        return '<div class="neo-inset row-between" style="margin-bottom:6px;font-size:12px;">' +
          '<span>কার্যকর মাস: <strong>' + FS.toBn(h.from) + '</strong></span>' +
          '<strong>' + FS.taka(h.rate) + ' / মাস</strong>' +
        '</div>';
      }).join('') : '<div class="muted">কোনো রেট পরিবর্তন হিস্ট্রি নেই (সমিতির ডিফল্ট হার চলছে)।</div>';

      FS.UI.openModal('সাবেক জমা ও মাসিক চাঁদা পরিবর্তন — ' + m.name,
        '<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
          'বর্তমান হার: <strong>' + FS.taka(st.currentRate) + '/মাস</strong> • মোট মূলধন: <strong>' + FS.taka(st.totalPrincipal) + '</strong> • অর্জিত শেয়ার: <strong>' + FS.toBn(st.effectiveShares) + '</strong>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">সাবেক জমা / Legacy (৳)</label><input id="rh-legacy" type="number" class="neo-input" value="' + cfg.legacy_deposit + '" /></div>' +
          '<div><label class="field-lbl">হিসাব শুরুর মাস</label><input id="rh-start" type="month" class="neo-input" value="' + FS.esc(cfg.start_month || st.startMonth) + '" /></div>' +
        '</div>' +
        '<hr style="border:none;border-top:1px solid rgba(148,163,184,0.25);margin:12px 0;" />' +
        '<div style="font-weight:700;margin-bottom:4px;">নতুন মাসিক চাঁদার হার কার্যকর করুন (পুরোনো মাস অপরিবর্তিত থাকবে)</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">কার্যকর মাস</label><input id="rh-from" type="month" class="neo-input" value="' + FS.curPeriod() + '" /></div>' +
          '<div><label class="field-lbl">নতুন মাসিক চাঁদা (৳)</label><input id="rh-rate" type="number" class="neo-input" placeholder="' + st.currentRate + '" /></div>' +
        '</div>' +
        '<button id="btn-rh-save" class="btn btn-coral" style="width:100%;margin-top:14px;">আপডেট সেভ করুন</button>' +
        '<div class="field-lbl" style="margin-top:14px;">চাঁদা পরিবর্তনের ইতিহাস</div>' + histHtml,
        function() {
          document.getElementById('btn-rh-save').onclick = async function() {
            var newRateVal = Number(document.getElementById('rh-rate').value || 0);
            var payload = {
              somity_id: FS.App.activeSomityId,
              member_id: memberId,
              legacy_deposit: Math.max(0, Number(document.getElementById('rh-legacy').value || 0)),
              start_month: document.getElementById('rh-start').value || st.startMonth
            };
            if (newRateVal > 0) {
              payload.add_rate_change = {
                from: document.getElementById('rh-from').value || FS.curPeriod(),
                rate: newRateVal,
                shares: m.shares || 1
              };
            }
            var r = await FS.Api.call('member_rate_update', payload);
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
      );
    }
  };
})(window);
