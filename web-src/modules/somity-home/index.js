(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  FS.LedgerCalc = {
    compute: function(state, targetPeriod) {
      var openingCash = Math.max(0, Number((state.settings || {}).opening_cash || 0));
      var wallets = { cash: openingCash, bkash: 0, nagad: 0, bank: 0 };
      var memberPrincipal = {};
      var memberDividend = {};
      var memberSavings = {};
      var memberAdvanceCredit = {};
      var paidInPeriod = {};
      var otherPaidInPeriod = 0;
      var hasAnonLedger = false;
      var totalSavings = 0;
      var totalFines = 0;
      var totalOfficeIn = 0;
      var totalOfficeOut = 0;
      var totalInvestProfit = 0;
      var totalInvestLoss = 0;
      var totalLoanDisbursed = 0;
      var totalLoanRepaid = 0;
      var totalLoanTaken = 0;
      var totalLoanTakenRepaid = 0;
      var totalAssetInvestOut = 0;
      var totalAssetReturnIn = 0;
      var totalDividend = 0;
      var totalDividendReinvest = 0;
      var totalDividendCash = 0;
      var memberDividendCash = {};
      var welfareIn = 0;
      var welfareOut = 0;
      var period = FS.normalizePeriod(targetPeriod || FS.curPeriod());
      var todayStr = FS.formatDateBn(Date.now());
      var todayCollected = 0;

      // Include Legacy Deposits in memberPrincipal (separate from live wallet cash to avoid double counting)
      (state.members || []).forEach(function(m) {
        var cfg = FS.SmartPay ? FS.SmartPay.parseConfig(m) : { legacy_deposit: 0 };
        if (cfg.legacy_deposit > 0) {
          memberPrincipal[m.member_id] = (memberPrincipal[m.member_id] || 0) + cfg.legacy_deposit;
          memberSavings[m.member_id] = (memberSavings[m.member_id] || 0) + cfg.legacy_deposit;
        }
      });

      (state.ledger || []).forEach(function(tx) {
        if (String(tx.is_voided) === 'yes') return;
        var amt = Number(tx.amount) || 0;
        var acc = wallets.hasOwnProperty(tx.account_type) ? tx.account_type : 'cash';
        var t = String(tx.type || 'installment');
        var isToday = FS.formatDateBn(tx.created_at) === todayStr;

        if (t === 'installment' || t === 'deposit') {
          wallets[acc] += amt;
          totalSavings += amt;
          var txPer = FS.normalizePeriod(tx.period);
          if (tx.member_id === '__OTHER_MEMBER__') {
            hasAnonLedger = true;
            if (txPer === period) otherPaidInPeriod += amt;
          } else if (tx.member_id) {
            memberPrincipal[tx.member_id] = (memberPrincipal[tx.member_id] || 0) + amt;
            memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
            if (txPer === period) {
              paidInPeriod[tx.member_id] = (paidInPeriod[tx.member_id] || 0) + amt;
              if (String(tx.is_advance) === 'yes') {
                memberAdvanceCredit[tx.member_id] = (memberAdvanceCredit[tx.member_id] || 0) + amt;
              }
            }
          }
          if (isToday) todayCollected += amt;
        } else if (t === 'onetime_capital') {
          wallets[acc] += amt;
          totalSavings += amt;
          if (tx.member_id === '__OTHER_MEMBER__') { hasAnonLedger = true; } else if (tx.member_id) {
            memberPrincipal[tx.member_id] = (memberPrincipal[tx.member_id] || 0) + amt;
            memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
          }
          if (isToday) todayCollected += amt;
        } else if (t === 'withdraw') {
          wallets[acc] -= amt;
          totalSavings -= amt;
          if (tx.member_id === '__OTHER_MEMBER__') { hasAnonLedger = true; } else if (tx.member_id) {
            memberPrincipal[tx.member_id] = (memberPrincipal[tx.member_id] || 0) - amt;
            memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) - amt;
          }
        } else if (t === 'fine') {
          wallets[acc] += amt;
          totalFines += amt;
          if (isToday) todayCollected += amt;
        } else if (t === 'office_income') {
          wallets[acc] += amt;
          totalOfficeIn += amt;
          if (isToday) todayCollected += amt;
        } else if (t === 'office_expense') {
          wallets[acc] -= amt;
          totalOfficeOut += amt;
        } else if (t === 'invest_profit') {
          wallets[acc] += amt;
          totalInvestProfit += amt;
        } else if (t === 'invest_loss') {
          wallets[acc] -= amt;
          totalInvestLoss += amt;
        } else if (t === 'loan_disburse') {
          wallets[acc] -= amt;
          totalLoanDisbursed += amt;
        } else if (t === 'loan_repay') {
          wallets[acc] += amt;
          totalLoanRepaid += amt;
          if (isToday) todayCollected += amt;
        } else if (t === 'loan_taken') {
          wallets[acc] += amt;
          totalLoanTaken += amt;
        } else if (t === 'loan_taken_repay') {
          wallets[acc] -= amt;
          totalLoanTakenRepaid += amt;
        } else if (t === 'transfer_in') {
          wallets[acc] += amt;
        } else if (t === 'transfer_out') {
          wallets[acc] -= amt;
        } else if (t === 'asset_invest') {
          wallets[acc] -= amt;
          totalAssetInvestOut += amt;
        } else if (t === 'asset_return') {
          wallets[acc] += amt;
          totalAssetReturnIn += amt;
        } else if (t === 'dividend') {
          totalDividend += amt;
          if (tx.member_id === '__OTHER_MEMBER__') { hasAnonLedger = true; } else if (tx.member_id) {
            memberDividend[tx.member_id] = (memberDividend[tx.member_id] || 0) + amt;
            memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
          }
        } else if (t === 'dividend_reinvest') {
          totalDividendReinvest += amt;
          totalSavings += amt;
          if (tx.member_id === '__OTHER_MEMBER__') { hasAnonLedger = true; } else if (tx.member_id) {
            memberPrincipal[tx.member_id] = (memberPrincipal[tx.member_id] || 0) + amt;
            memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
          }
        } else if (t === 'dividend_cash') {
          wallets[acc] -= amt;
          totalDividendCash += amt;
          if (tx.member_id === '__OTHER_MEMBER__') { hasAnonLedger = true; } else if (tx.member_id) {
            memberDividendCash[tx.member_id] = (memberDividendCash[tx.member_id] || 0) + amt;
          }
        } else if (t === 'welfare_in') {
          wallets[acc] += amt;
          welfareIn += amt;
        } else if (t === 'welfare_out') {
          wallets[acc] -= amt;
          welfareOut += amt;
        }
      });

      var activeLoansCount = 0;
      var totalLoansReceivable = 0;
      var totalLoansPayable = 0;
      (state.loans || []).forEach(function(ln) {
        if (ln.status === 'active') {
          var lm = {}; try { lm = JSON.parse(ln.meta_json || '{}'); } catch (e) {}
          var totalDue = Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100);
          var rem = Math.max(0, totalDue - Number(ln.paid_amount || 0));
          if (lm.direction === 'taken') {
            totalLoansPayable += rem;
          } else {
            activeLoansCount++;
            totalLoansReceivable += rem;
          }
        }
      });

      var canSeeAllLoans = FS.hasPerm(state, 'can_manage_loans') || FS.hasPerm(state, 'can_view_audit') || FS.hasPerm(state, 'can_collect');
      if (!canSeeAllLoans && state.loan_summary) {
        activeLoansCount = Number(state.loan_summary.active_count || 0);
        totalLoansReceivable = Number(state.loan_summary.total_receivable || 0);
        totalLoansPayable = Number(state.loan_summary.total_payable || 0);
      }

      var liquidTotal = wallets.cash + wallets.bkash + wallets.nagad + wallets.bank;
      var loanCashNetOut = totalLoanDisbursed - totalLoanRepaid;
      var payableCashNetIn = totalLoanTaken - totalLoanTakenRepaid;
      var assetNetInvested = totalAssetInvestOut - totalAssetReturnIn;
      var welfareBalance = Math.round(welfareIn - welfareOut);
      var netProfit = totalFines + totalOfficeIn + totalInvestProfit - totalOfficeOut - totalInvestLoss - totalDividend - totalDividendReinvest - totalDividendCash;

      // Exact Double-Entry Identity:
      // Assets (Liquid Wallets + Net Loan Out + Net Capital Invested in Assets) === Opening Cash + Payables + Member Savings + Dividends + Welfare Fund + Net Profit
      var assetsSide = Math.round(liquidTotal + loanCashNetOut + assetNetInvested);
      var equitySide = Math.round(openingCash + payableCashNetIn + totalSavings + totalDividend + welfareBalance + netProfit);
      var doubleEntryDiff = Math.abs(assetsSide - equitySide);
      var doubleEntryOk = doubleEntryDiff === 0;

      var totalFund = Math.round(liquidTotal + totalLoansReceivable + Math.max(0, assetNetInvested));
      var activeMembers = (state.members || []).filter(function(m) { return m.status === 'active'; });
      var instAmt = Number((state.settings || {}).installment_amount || 500);
      var shareholderMembers = activeMembers.filter(function(m) {
        return m.shares === undefined || m.shares === '' || Number(m.shares) > 0;
      });
      var expectedMonthly = shareholderMembers.reduce(function(acc, m) {
        var r = FS.SmartPay ? FS.SmartPay.getRateForMonth(state, m, period) : (Math.max(1, Number(m.shares || 1)) * instAmt);
        return acc + r;
      }, 0);

      var collectedMonthly = 0;
      var defaulters = [];
      var paidMembers = [];

      shareholderMembers.forEach(function(m) {
        var req = FS.SmartPay ? FS.SmartPay.getRateForMonth(state, m, period) : (Math.max(1, Number(m.shares || 1)) * instAmt);
        var effPaid = paidInPeriod[m.member_id] || 0;
        var advCredit = memberAdvanceCredit[m.member_id] || 0;
        collectedMonthly += Math.min(req, effPaid);
        if (effPaid < req) {
          defaulters.push({ member: m, required: req, paid: effPaid, due: req - effPaid });
        } else {
          paidMembers.push({ member: m, required: req, paid: effPaid, isAdvanceCovered: advCredit > 0 });
        }
      });

      if (hasAnonLedger && otherPaidInPeriod > 0) {
        collectedMonthly = Math.min(expectedMonthly, collectedMonthly + otherPaidInPeriod);
      }
      var paidCount = paidMembers.length;
      var unpaidCount = defaulters.length;
      if (hasAnonLedger && state.public_period_stats && state.public_period_stats.period === period) {
        paidCount = Number(state.public_period_stats.paid_count || 0);
        unpaidCount = Number(state.public_period_stats.unpaid_count || 0);
      }
      var pct = expectedMonthly > 0 ? Math.min(100, Math.round((collectedMonthly / expectedMonthly) * 100)) : 0;

      return {
        period: period,
        wallets: wallets,
        liquidTotal: liquidTotal,
        totalFund: totalFund,
        totalSavings: totalSavings,
        totalFines: totalFines,
        totalOfficeIn: totalOfficeIn,
        totalOfficeOut: totalOfficeOut,
        totalDividend: totalDividend,
        totalDividendReinvest: Math.round(totalDividendReinvest),
        totalDividendCash: Math.round(totalDividendCash),
        memberDividendCash: memberDividendCash,
        welfareIn: Math.round(welfareIn),
        welfareOut: Math.round(welfareOut),
        welfareBalance: welfareBalance,
        openingCash: openingCash,
        totalLoansReceivable: Math.round(totalLoansReceivable),
        totalLoansPayable: Math.round(totalLoansPayable),
        assetNetInvested: Math.round(Math.max(0, assetNetInvested)),
        totalInvestProfit: Math.round(totalInvestProfit),
        totalInvestLoss: Math.round(totalInvestLoss),
        activeLoansCount: activeLoansCount,
        netProfit: Math.round(netProfit),
        todayCollected: Math.round(todayCollected),
        memberPrincipal: memberPrincipal,
        memberDividend: memberDividend,
        memberSavings: memberSavings,
        paidInPeriod: paidInPeriod,
        expectedMonthly: expectedMonthly,
        collectedMonthly: collectedMonthly,
        collectionPct: pct,
        activeMembers: activeMembers,
        defaulters: defaulters,
        paidMembers: paidMembers,
        paidCount: paidCount,
        unpaidCount: unpaidCount,
        hasAnonLedger: hasAnonLedger,
        assetsSide: assetsSide,
        equitySide: equitySide,
        doubleEntryDiff: doubleEntryDiff,
        doubleEntryOk: doubleEntryOk
      };
    }
  };

  var dashPeriod = FS.curPeriod();
  var BN_MONTHS_SHORT = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];

  FS.SomityHome = {
    render: function(container, state) {
      var session = FS.Auth.getSession();
      var myUid = session && session.user ? session.user.user_id : '';
      var myMem = (state.members || []).find(function(m) { return m.user_id === myUid && m.status === 'active'; });
      var c = FS.LedgerCalc.compute(state, dashPeriod);
      var ext = FS._HomeHubs ? FS._HomeHubs.computeExtended(state, c) : null;
      var mySavings = myMem ? (c.memberSavings[myMem.member_id] || 0) : 0;
      var isStaff = FS.hasPerm(state, 'can_collect');
      var isAdmin = FS.hasPerm(state, 'can_approve_members');
      var isHubUser = state.role !== 'member';
      var isMemberView = FS.isMemberViewActive(state);
      var showAdminFeatures = isHubUser && !isMemberView;
      var isPro = FS.getUiMode() === 'pro';

      var pinned = (state.chat || []).filter(function(m) { return m.is_pinned === 'yes'; }).slice(-1)[0];
      var latestPolVer = (state.policies || []).length || 1;
      var myAck = (state.policy_acks || []).some(function(a) { return a.user_id === myUid && Number(a.policy_version) === latestPolVer; });

      var html = '';

      // 0. Pending Consent Invites from Other Somities (1-Tap Accept/Decline directly on Home!)
      if (FS.Launcher && typeof FS.Launcher.renderPendingInvitesHtml === 'function') {
        html += FS.Launcher.renderPendingInvitesHtml(session && session.pending_invites);
      }

      // 0.5 Targeted App-Admin Notice & Subscription Expiry Reminder for this Somity
      var somMeta = state.somity_meta || {};
      if (somMeta.somity_notice) {
        html += '<div class="glass-card" style="border-left:4px solid var(--accent-blue);padding:11px 14px;margin-bottom:10px;">' +
          '<span class="badge badge-blue">অ্যাপ অ্যাডমিন বার্তা</span>' +
          '<div style="margin-top:5px;font-weight:700;font-size:13px;">' + FS.esc(somMeta.somity_notice) + '</div>' +
        '</div>';
      }
      if (showAdminFeatures && somMeta.expiry_date) {
        var expTs = Date.parse(somMeta.expiry_date + 'T23:59:59');
        if (!isNaN(expTs)) {
          var daysLeft = Math.ceil((expTs - Date.now()) / 86400000);
          if (daysLeft <= 7) {
            html += '<div class="glass-card" style="border-left:4px solid #DC2626;padding:11px 14px;margin-bottom:10px;">' +
              '<span class="badge badge-coral">' + (daysLeft < 0 ? 'মেয়াদ উত্তীর্ণ' : 'মেয়াদ রিমাইন্ডার') + '</span>' +
              '<div style="margin-top:4px;font-size:12.5px;">' +
                (daysLeft < 0
                  ? ('আপনার সমিতির প্ল্যানের মেয়াদ ' + FS.esc(somMeta.expiry_date) + ' তারিখে শেষ হয়েছে। নবায়নের জন্য অ্যাপ অ্যাডমিনের সাথে যোগাযোগ করুন।')
                  : ('প্ল্যানের মেয়াদ শেষ হতে আর ' + FS.toBn(Math.max(0, daysLeft)) + ' দিন বাকি (' + FS.esc(somMeta.expiry_date) + ')।')) +
              '</div>' +
            '</div>';
          }
        }
      }

      // 1. Pinned Official Notice Banner (Strip invite code from Home page for clean first-page UI; Admin sees it in Somity/Launcher)
      if (pinned) {
        var pinText = String(pinned.text || '');
        if (isMemberView || state.role === 'member') {
          pinText = pinText.replace(/\s*ইনভাইট\s*কোড\s*[:：]\s*FS-[A-Z0-9-]+\.?/gi, '').trim();
        }
        if (pinText) {
          html += '<div class="glass-card" style="border-left:4px solid var(--accent);padding:12px 14px;">' +
            '<div class="row-between"><span class="badge badge-coral">পিন্ড নোটিশ</span><span class="muted">' + FS.formatDateBn(pinned.created_at) + '</span></div>' +
            '<div style="margin-top:6px;font-weight:700;">' + FS.esc(pinText) + '</div>' +
          '</div>';
        }
      }

      // 1.5 Hybrid Workspace View Toggle for Owner & Staff (Admin Panel <-> My Member View)
      if (isHubUser) {
        html +=
          '<div class="seg-tabs" style="margin-bottom:12px;">' +
            '<button class="seg-tab ' + (!isMemberView ? 'active' : '') + '" data-ws-view="admin">অ্যাডমিন প্যানেল</button>' +
            '<button class="seg-tab ' + (isMemberView ? 'active' : '') + '" data-ws-view="member">আমার সদস্য ভিউ</button>' +
          '</div>';
      }

      // 2. Policy Ack & Pending Alerts (Admin alerts shown ONLY in Admin Panel mode)
      if (!myAck) {
        html += '<div class="glass-card row-between" style="padding:11px 14px;">' +
          '<div><strong>নীতিমালা (v' + FS.toBn(latestPolVer) + ') সম্মতি বাকি</strong><div class="muted">পড়ে "আমি একমত" বাটনে ট্যাপ করুন</div></div>' +
          '<button id="hm-go-pol" class="btn btn-sm btn-coral">দেখুন</button>' +
        '</div>';
      }
      var pendingPayReqs = (state.payment_requests || []).filter(function(r) { return r.status === 'pending'; });
      if (showAdminFeatures && isStaff && pendingPayReqs.length > 0) {
        html += '<div class="glass-card row-between" style="border-left:4px solid #10B981;padding:11px 14px;">' +
          '<div><strong>' + FS.toBn(pendingPayReqs.length) + 'টি সেল্ফ পেমেন্ট রিকোয়েস্ট</strong><div class="muted">যাচাই করে ১-ক্লিকে অনুমোদন করুন</div></div>' +
          '<button id="hm-go-payreqs" class="btn btn-sm btn-green">দেখুন</button>' +
        '</div>';
      }
      if (showAdminFeatures && isAdmin && (state.join_requests || []).length > 0) {
        html += '<div class="glass-card row-between" style="padding:11px 14px;">' +
          '<div><strong>' + FS.toBn(state.join_requests.length) + ' জন নতুন যোগদানের আবেদন</strong><div class="muted">সদস্য ট্যাবে অ্যাপ্রুভ করুন</div></div>' +
          '<button id="hm-go-reqs" class="btn btn-sm btn-blue">অ্যাপ্রুভ</button>' +
        '</div>';
      }
      var pendingMcReqs = (state.governance || []).filter(function(g) { return g.kind === 'maker_checker' && g.status === 'pending'; });
      if (showAdminFeatures && ['owner', 'admin'].indexOf(state.role) !== -1 && pendingMcReqs.length > 0) {
        html += '<div class="glass-card row-between" style="border-left:4px solid #F59E0B;padding:11px 14px;">' +
          '<div><strong>' + FS.toBn(pendingMcReqs.length) + 'টি বড় লেনদেন ২য় অনুমোদন বাকি</strong><div class="muted">Maker-Checker যাচাই করে অনুমোদন দিন</div></div>' +
          '<button id="hm-go-mc" class="btn btn-sm btn-gold">দেখুন</button>' +
        '</div>';
      }
      var modsHome = (state.settings && state.settings.modules) || {};
      if (modsHome.welfare_fund) {
        html += '<div class="glass-card row-between" style="border-left:4px solid #10B981;padding:10px 14px;margin-bottom:10px;">' +
          '<div><strong>কল্যাণ ও জরুরি তহবিল</strong><div class="muted">জমা: ' + FS.taka(c.welfareIn || 0) + ' • সাহায্য ব্যয়: ' + FS.taka(c.welfareOut || 0) + '</div></div>' +
          '<div class="row-gap" style="gap:6px;"><strong style="color:var(--accent-green);">' + FS.taka(c.welfareBalance || 0) + '</strong>' +
            (showAdminFeatures ? '<button id="hm-go-wf" class="btn btn-sm btn-green">খুলুন</button>' : '') +
          '</div>' +
        '</div>';
      }
      var pendingLoanReqs = (state.loan_requests || []).filter(function(r) { return r.status === 'pending'; });
      if (showAdminFeatures && FS.hasPerm(state, 'can_manage_loans') && pendingLoanReqs.length > 0) {
        html += '<div class="glass-card row-between" style="border-left:4px solid var(--accent-blue);padding:11px 14px;">' +
          '<div><strong>' + FS.toBn(pendingLoanReqs.length) + 'টি নতুন ঋণ আবেদন</strong><div class="muted">হিসাব → ঋণ ট্যাবে পর্যালোচনা করুন</div></div>' +
          '<button id="hm-go-loanreqs" class="btn btn-sm btn-blue">দেখুন</button>' +
        '</div>';
      }
      var myGuarReqs = (state.loan_requests || []).filter(function(r) { return r.guarantor_user_id === myUid && r.guarantor_status === 'pending' && r.status === 'awaiting_guarantor'; });
      if (myGuarReqs.length > 0) {
        html += '<div class="glass-card row-between" style="border-left:4px solid #F59E0B;padding:11px 14px;">' +
          '<div><strong>' + FS.toBn(myGuarReqs.length) + 'টি জামিনদার সম্মতির অনুরোধ</strong><div class="muted">সম্মতি বা বাতিল করতে আমার ঋণ ট্যাবে যান</div></div>' +
          '<button id="hm-go-myguar" class="btn btn-sm btn-gold">দেখুন</button>' +
        '</div>';
      }

      // 2.4 Upcoming Meeting Schedule + RSVP (with Absence Reason) + Questions Card (Visible to ALL Members!)
      if (FS._DayTools) {
        html += FS._DayTools.renderUpcomingMeetingHomeCard(state);
      }

      // 2.5 F-04 Inspired 4 Hero KPI Cards + Member Personal Finance & Countdown + 5 Collapsible Hubs
      if (FS._HomeHubs && ext) {
        html += FS._HomeHubs.renderHeroKpisHtml(c, ext);
        if (isMemberView && myMem) {
          html += FS._HomeHubs.renderMemberCountdownAndFinanceHtml(state, myMem, c, ext);
        }
        if (showAdminFeatures) {
          html += FS._HomeHubs.renderBackupReminderHtml(state);
        }
        html += FS._HomeHubs.renderFiveHubsHtml(state, c, ext, showAdminFeatures);
        html += FS._HomeHubs.renderAllMetricsFoldHtml(state, c, ext, showAdminFeatures);
        html += FS._HomeHubs.renderInvestmentSectorCardHtml(ext, showAdminFeatures);
      }

      // 3. Main 3D Neumorphic Statistic Donut Card + Double-Entry Proof
      html +=
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:6px;">' +
            '<div>' +
              '<div class="row-gap" style="gap:6px;"><input id="hm-dash-month" type="month" class="neo-input" value="' + FS.esc(c.period) + '" style="width:138px;padding:4px 8px;font-size:12px;" /></div>' +
              '<div style="font-weight:700;font-size:15.5px;margin-top:4px;">মাসিক কিস্তি আদায়ের হার</div>' +
            '</div>' +
            '<span class="badge ' + (c.doubleEntryOk ? 'badge-green' : 'badge-coral') + '">' +
              (c.doubleEntryOk ? 'ডাবল-এন্ট্রি মিল ✓' : 'অমিল: ' + FS.taka(c.doubleEntryDiff)) +
            '</span>' +
          '</div>' +
          FSCharts.renderNeoDonut(c.collectionPct, 'মাসিক আদায়', FS.taka(c.collectedMonthly)) +
          '<div class="grid-2" style="margin-top:10px;">' +
            '<div class="neo-inset" style="padding:10px;">' +
              '<div class="muted">মোট তহবিল (বকেয়া ঋণসহ)</div>' +
              '<div style="font-weight:700;font-size:16px;color:var(--accent-blue);">' + FS.taka(c.totalFund) + '</div>' +
            '</div>' +
            '<div class="neo-inset" style="padding:10px;">' +
              '<div class="muted">আমার নিজস্ব সঞ্চয়</div>' +
              '<div style="font-weight:700;font-size:16px;color:var(--accent-green);">' + FS.taka(mySavings) + '</div>' +
            '</div>' +
          '</div>' +
          ((isPro || isMemberView) ?
            '<div class="neo-inset" style="margin-top:10px;font-size:12.5px;">' +
              '<div class="row-between"><span class="muted">সমিতির মোট সদস্য সঞ্চয়</span><strong>' + FS.taka(c.totalSavings) + '</strong></div>' +
              '<div class="row-between" style="margin-top:4px;"><span class="muted">চলমান ঋণ (' + FS.toBn(c.activeLoansCount) + 'টি) মোট বকেয়া</span><strong>' + FS.taka(c.totalLoansReceivable) + '</strong></div>' +
              '<div class="row-between" style="margin-top:4px;"><span class="muted">বিনিয়োগকৃত মূলধন (FDR/জমি/প্রকল্প)</span><strong>' + FS.taka(c.assetNetInvested) + '</strong></div>' +
              '<div class="row-between" style="margin-top:4px;"><span class="muted">সমিতির দেনা (Loan Payable)</span><strong style="color:var(--accent);">' + FS.taka(c.totalLoansPayable) + '</strong></div>' +
              '<div class="row-between" style="margin-top:4px;"><span class="muted">বণ্টনযোগ্য নিট মুনাফা</span><strong style="color:var(--accent-green);">' + FS.taka(c.netProfit) + '</strong></div>' +
              (isMemberView
                ? ((!c.hasAnonLedger || (state.public_period_stats && state.public_period_stats.period === c.period))
                    ? '<div class="row-between" style="margin-top:4px;"><span class="muted">চলতি মাসের আদায় অবস্থান</span><strong>পরিশোধিত ' + FS.toBn(c.paidCount) + ' জন • বাকি ' + FS.toBn(c.unpaidCount) + ' জন</strong></div>'
                    : '')
                : '<div class="row-between" style="margin-top:4px;"><span class="muted">আজকের মোট আদায়</span><strong>' + FS.taka(c.todayCollected) + '</strong></div>') +
            '</div>' : '') +
        '</div>';

      // 4. 4-Wallet Breakdown (Cash / bKash / Nagad / Bank)
      html +=
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:10px;">' +
            '<span style="font-weight:700;">টাকা কোথায় আছে (৪ ওয়ালেট)</span>' +
            '<span class="badge badge-blue">মোট নগদ: ' + FS.taka(c.liquidTotal) + '</span>' +
          '</div>' +
          '<div class="grid-2">' +
            ['cash', 'bkash', 'nagad', 'bank'].map(function(k) {
              return '<div class="wallet-card">' +
                '<span class="muted">' + FS.WALLET_LABELS[k] + '</span>' +
                '<span class="wallet-val">' + FS.taka(c.wallets[k]) + '</span>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>';

      // 4.5 Asset Allocation Bar + 12-Month Annual Deposit Chart + Collapsible Summary Hub
      var allocParts = [
        { label: 'হাতে নগদ', val: Math.max(0, c.wallets.cash), color: '#10B981' },
        { label: 'মোবাইল ব্যাংকিং', val: Math.max(0, c.wallets.bkash + c.wallets.nagad), color: '#F59E0B' },
        { label: 'ব্যাংক', val: Math.max(0, c.wallets.bank), color: '#3B82F6' },
        { label: 'বিনিয়োগ/FDR/জমি', val: Math.max(0, c.assetNetInvested), color: '#7C3AED' },
        { label: 'ঋণ পাওনা', val: Math.max(0, c.totalLoansReceivable), color: '#FA5238' }
      ];
      var allocTotal = allocParts.reduce(function(a, p) { return a + p.val; }, 0);
      var selYear = String(c.period || FS.curPeriod()).slice(0, 4);
      var monthlyTotals = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      (state.ledger || []).forEach(function(tx) {
        if (String(tx.is_voided) === 'yes') return;
        if (['installment', 'deposit', 'onetime_capital'].indexOf(tx.type) === -1) return;
        var tp = FS.normalizePeriod(tx.period);
        if (tp.indexOf(selYear + '-') === 0) {
          var mIdx = Math.max(0, Math.min(11, (parseInt(tp.slice(5, 7), 10) || 1) - 1));
          monthlyTotals[mIdx] += Number(tx.amount || 0);
        }
      });
      var maxMonthVal = Math.max.apply(null, monthlyTotals) || 1;

      html +=
        '<div class="neo-card">' +
          '<div class="row-between"><span style="font-weight:700;">সম্পদের বণ্টন (Asset Allocation)</span><span class="badge badge-green">' + FS.taka(allocTotal) + '</span></div>' +
          '<div class="alloc-bar">' +
            (allocTotal > 0
              ? allocParts.map(function(p) {
                  var w = (p.val / allocTotal) * 100;
                  return w > 0 ? '<div class="alloc-seg" style="width:' + w.toFixed(1) + '%;background:' + p.color + ';"></div>' : '';
                }).join('')
              : '') +
          '</div>' +
          '<div class="alloc-legend">' +
            allocParts.map(function(p) {
              return '<div class="alloc-leg-item"><span class="alloc-dot" style="background:' + p.color + ';"></span><span class="muted">' + p.label + '</span><strong style="margin-left:auto;">' + FS.taka(p.val) + '</strong></div>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div class="neo-card">' +
          '<div class="row-between"><span style="font-weight:700;">১২ মাসের বার্ষিক জমা (' + FS.toBn(selYear) + ')</span>' + (showAdminFeatures && FS.hasPerm(state, 'can_export_reports') ? '<button id="hm-open-repcenter" class="btn btn-sm btn-gold">রিপোর্ট কেন্দ্র</button>' : '') + '</div>' +
          '<div class="year-bars">' +
            monthlyTotals.map(function(v, idx) {
              var h = v > 0 ? Math.max(10, Math.round((v / maxMonthVal) * 100)) : 4;
              return '<div class="year-bar-col" title="' + BN_MONTHS_SHORT[idx] + ': ' + FS.taka(v) + '">' +
                '<div class="year-bar-track"><div class="year-bar-fill" style="height:' + h + '%;opacity:' + (v > 0 ? '1' : '0.2') + ';"></div></div>' +
                '<div class="year-bar-lbl">' + BN_MONTHS_SHORT[idx] + '</div>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>' +
        '';

      // 5. Role-Specific Quick Actions (Tier 2 Owner / Tier 3 Delegated Staff / Tier 4 Member)
      var appCfg = FS.Auth.getAppConfig();
      if (appCfg.broadcast_notice) {
        html = '<div class="broadcast-strip"><strong>সিস্টেম নোটিশ: </strong>' + FS.esc(appCfg.broadcast_notice) + '</div>' + html;
      }
      // 5A. Personal Member Status Portal (Shown for Regular Members AND Admins in 'আমার সদস্য ভিউ')
      if (isMemberView && myMem) {
        var isZeroShareMgr = myMem.shares !== undefined && myMem.shares !== '' && Number(myMem.shares) === 0;
        var msMy = (!isZeroShareMgr && FS.SmartPay) ? FS.SmartPay.computeMemberStatus(state, myMem) : null;
        html +=
          '<div class="neo-card" style="padding:13px;">' +
            '<div class="row-between" style="margin-bottom:8px;">' +
              '<div><strong>আমার সদস্য পোর্টাল</strong>' +
              '<div class="muted">' + FS.esc(myMem.name) + ' • #' + FS.esc(FS.padMemberNo(myMem.member_no)) + ' • ' + FS.esc(FS.ROLE_LABELS[state.role] || state.role) + '</div></div>' +
              (isZeroShareMgr ? '<span class="badge badge-blue">শুধু ম্যানেজার (০ শেয়ার)</span>' : '<span class="badge badge-green">শেয়ার: ' + FS.toBn(myMem.shares || 1) + '</span>') +
            '</div>' +
            (isZeroShareMgr
              ? '<div class="neo-inset muted" style="margin-bottom:9px;font-size:12px;">আপনি এই সমিতিতে ০-শেয়ার ম্যানেজার হিসেবে আছেন (মাসিক কিস্তিমুক্ত)।</div>'
              : (msMy
                ? '<div class="neo-inset" style="margin-bottom:9px;font-size:12px;">' +
                    '<div class="row-between"><span>পরিশোধিত মাস:</span><strong>' + FS.esc(msMy.paidThroughLabel) + '</strong></div>' +
                    (msMy.initialDepositRequired > 0 ? '<div class="row-between" style="margin-top:3px;"><span>প্রাথমিক জমা:</span><strong>' + FS.taka(msMy.initialDepositPaid) + ' / ' + FS.taka(msMy.initialDepositRequired) + '</strong></div>' : '') +
                    '<div class="row-between" style="margin-top:3px;"><span>অবস্থা:</span><strong style="color:' + (msMy.dueAmount > 0 ? 'var(--accent)' : 'var(--accent-green)') + ';">' +
                      (msMy.dueAmount > 0 ? ('বকেয়া ' + FS.taka(msMy.dueAmount) + ' (' + FS.toBn(msMy.dueMonths) + ' মাস)') : (msMy.advanceAmount > 0 ? ('অগ্রিম ' + FS.taka(msMy.advanceAmount) + ' (' + FS.toBn(msMy.advanceMonths) + ' মাস)') : 'হালনাগাদ ✓')) +
                    '</strong></div>' +
                  '</div>'
                : '')) +
            (!isZeroShareMgr ? '<button id="qa-self-pay" class="btn btn-coral" style="width:100%;margin-bottom:8px;">' + FSIcons.svg('plus', 15) + ' আমি কিস্তি পাঠিয়েছি (পেমেন্ট রিকোয়েস্ট)</button>' : '') +
            '<div class="grid-2" style="gap:7px;">' +
              '<button id="qa-my-pb" class="btn btn-sm btn-blue">আমার পাসবই</button>' +
              '<button id="qa-my-idcard" class="btn btn-sm btn-gold">ID কার্ড</button>' +
              '<button id="qa-my-kyc" class="btn btn-sm">আমার KYC</button>' +
              '<button id="qa-my-prof" class="btn btn-sm">ছবি / ঠিকানা</button>' +
              '<button id="qa-my-verify" class="btn btn-sm">রসিদ যাচাই</button>' +
              '<button id="qa-my-calc" class="btn btn-sm">ঋণ ক্যালকুলেটর</button>' +
            '</div>' +
          '</div>';
      }

      // 5B. Staff & Admin Command Actions — 8-Button Pro Quick Grid (Shown ONLY in 'অ্যাডমিন প্যানেল' mode)
      if (showAdminFeatures && FS._HomeHubs) {
        html += FS._HomeHubs.renderAdminQuickGrid8Html(state, isStaff, isAdmin);
      } else if (showAdminFeatures) {
        html += '<button id="qa-collect" class="btn btn-coral">কিস্তি</button><button id="qa-bulk-collect" class="btn btn-green">বাল্ক</button><button id="qa-expense" class="btn btn-blue">খরচ</button>';
      }

      // 5.5 High-Due Priority Alert & 6. Named Daily Defaulter List (Admin/Staff Panel ONLY — never expose other members' dues to regular members!)
      if (showAdminFeatures) {
        var highDues = FS.SmartPay ? FS.SmartPay.getHighDueList(state) : [];
        if (isStaff && highDues.length > 0) {
          html += '<div class="neo-card">' +
            '<div class="row-between" style="margin-bottom:8px;">' +
              '<strong>সর্বোচ্চ বকেয়া অগ্রাধিকার (High-Due)</strong>' +
              '<span class="badge badge-coral">' + FS.toBn(highDues.length) + ' জন</span>' +
            '</div>' +
            highDues.slice(0, 4).map(function(x) {
              return '<div class="matrix-row">' +
                '<div><strong>' + FS.esc(x.member.name) + '</strong> <span class="muted">#' + FS.esc(FS.padMemberNo(x.member.member_no)) + '</span>' +
                '<div class="muted">মোট বকেয়া: <strong style="color:var(--accent);">' + FS.taka(x.status.dueAmount) + '</strong> (' + FS.toBn(x.status.dueMonths) + ' মাস)</div></div>' +
                '<button class="btn btn-sm btn-coral" data-qpay="' + FS.esc(x.member.member_id) + '" data-qamt="' + x.status.dueAmount + '">আদায়</button>' +
              '</div>';
            }).join('') +
          '</div>';
        }

        html +=
          '<div class="neo-card">' +
            '<div class="row-between" style="margin-bottom:10px;">' +
              '<div>' +
                '<div style="font-weight:700;">আজকের আদায় ও বকেয়া তালিকা</div>' +
                '<div class="muted">পরিশোধিত: ' + FS.toBn(c.paidMembers.length) + ' • বাকি: ' + FS.toBn(c.defaulters.length) + ' জন</div>' +
              '</div>' +
              '<div class="row-gap" style="gap:5px;">' +
                (c.defaulters.length > 0 ? '<button id="btn-wa-all-due" class="btn btn-sm btn-green">বকেয়া WhatsApp</button>' : '') +
                '<span class="badge badge-coral">তারিখ: ' + FS.toBn((state.settings || {}).due_day || 10) + '</span>' +
              '</div>' +
            '</div>' +
            (c.defaulters.length === 0
              ? '<div class="neo-inset muted-center" style="color:var(--accent-green);font-weight:700;">সকল সদস্য চলতি মাসের কিস্তি পরিশোধ করেছেন ✓</div>'
              : c.defaulters.slice(0, isPro ? 60 : 8).map(function(item) {
                  var m = item.member;
                  return '<div class="matrix-row">' +
                    '<div>' +
                      '<div style="font-weight:700;">' + FS.esc(m.name) + ' <span class="muted">#' + FS.esc(FS.padMemberNo(m.member_no)) + '</span></div>' +
                      '<div class="muted">বকেয়া: <strong style="color:var(--accent);">' + FS.taka(item.due) + '</strong> • ' + FS.esc(m.area || 'সাধারণ') + '</div>' +
                    '</div>' +
                    '<div class="row-gap" style="gap:5px;">' +
                      (isStaff ? '<button class="btn btn-sm btn-green" data-qpay="' + FS.esc(m.member_id) + '" data-qamt="' + item.due + '">আদায়</button>' : '') +
                      '<button class="btn btn-sm" data-qsms="' + FS.esc(m.phone) + '" data-qname="' + FS.esc(m.name) + '" data-qdue="' + item.due + '">SMS</button>' +
                    '</div>' +
                  '</div>';
                }).join('')
            ) +
          '</div>';
      }

      // 7. Recent Transactions & Expenses Feed (Privacy-Filtered in Member View: OWN Transactions + General Org Income/Expense/Investments ONLY!)
      var memNameMap = {};
      (state.members || []).forEach(function(m) { memNameMap[m.member_id] = m.name; });
      var ORG_TRANSPARENT_TYPES = {
        office_income: true, office_expense: true,
        asset_invest: true, asset_return: true,
        invest_profit: true, invest_loss: true,
        loan_taken: true, loan_taken_repay: true,
        welfare_out: true
      };
      var recentTxs = (state.ledger || []).filter(function(t) {
        if (String(t.is_voided) === 'yes') return false;
        if (showAdminFeatures) return true;
        if (ORG_TRANSPARENT_TYPES[t.type]) return true;
        return !!(myMem && t.member_id === myMem.member_id);
      })
        .sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); })
        .slice(0, 8);

      html +=
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:10px;">' +
            '<div>' +
              '<div style="font-weight:700;">' + (showAdminFeatures ? 'সাম্প্রতিক লেনদেন ও খরচের বিবরণী' : 'আমার লেনদেন ও সমিতির আয়-ব্যয়') + '</div>' +
              '<div class="muted">' + (showAdminFeatures ? ('সর্বশেষ ' + FS.toBn(recentTxs.length) + 'টি এন্ট্রি (কিস্তি, আয়, ব্যয় ও ঋণ)') : 'আপনার নিজস্ব লেনদেন ও সমিতির সাধারণ আয়, ব্যয় ও বিনিয়োগ') + '</div>' +
            '</div>' +
            '<button id="hm-all-ledger" class="btn btn-sm btn-gold">' + (showAdminFeatures ? 'সব দেখুন →' : 'পাসবই →') + '</button>' +
          '</div>' +
          (recentTxs.length === 0
            ? '<div class="neo-inset muted-center">এখনো কোনো লেনদেন বা খরচ এন্ট্রি হয়নি।</div>'
            : recentTxs.map(function(tx) {
                var isOut = ['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'transfer_out', 'asset_invest', 'invest_loss', 'welfare_out', 'dividend_cash'].indexOf(tx.type) !== -1;
                var actorName = ORG_TRANSPARENT_TYPES[tx.type]
                  ? 'সমিতি অফিস'
                  : (tx.member_id ? (memNameMap[tx.member_id] || tx.member_id) : 'সমিতি অফিস');
                return '<div class="matrix-row">' +
                  '<div style="flex:1;min-width:0;">' +
                    '<div style="font-weight:700;font-size:13px;">' + FS.esc(actorName) + ' <span class="badge ' + (isOut ? 'badge-coral' : 'badge-blue') + '">' + FS.esc(FS.TX_TYPE_LABELS[tx.type] || tx.type) + '</span></div>' +
                    '<div class="muted" style="margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' +
                      FS.formatDateBn(tx.created_at) + ' • ' + FS.esc(FS.WALLET_LABELS[tx.account_type] || tx.account_type) +
                      (tx.note ? ' • ' + FS.esc(tx.note) : '') +
                    '</div>' +
                  '</div>' +
                  '<div style="text-align:right;margin-left:8px;">' +
                    '<div style="font-weight:700;font-size:13.5px;color:' + (isOut ? 'var(--accent)' : 'var(--accent-green)') + ';">' + (isOut ? '- ' : '+ ') + FS.taka(tx.amount) + '</div>' +
                    '<button class="btn btn-sm" style="padding:3px 8px;margin-top:3px;font-size:10.5px;" data-hm-rcpt="' + FS.esc(tx.tx_id) + '">রসিদ</button>' +
                  '</div>' +
                '</div>';
              }).join('')
          ) +
        '</div>';

      container.innerHTML = html;
      if (FS._HomeHubs) FS._HomeHubs.bindHubEvents(container, state);
      if (FS._DayTools) FS._DayTools.bindUpcomingMeetingHomeCard(container, state);
      if (document.getElementById('qa-my-verify') && FS._DayTools) document.getElementById('qa-my-verify').onclick = function() { FS._DayTools.openReceiptVerifierModal(state); };
      if (document.getElementById('qa-my-calc') && FS._DayTools) document.getElementById('qa-my-calc').onclick = function() { FS._DayTools.openLoanCalculatorModal(state); };

      if (FS.Launcher && typeof FS.Launcher.bindPendingInviteButtons === 'function') {
        FS.Launcher.bindPendingInviteButtons(container, function(res, dec) {
          if (dec === 'accept' && res.somity_id) FS.App.openSomity(res.somity_id);
          else FS.SomityHome.render(container, state);
        });
      }
      container.querySelectorAll('[data-ws-view]').forEach(function(b) {
        b.onclick = function() {
          FS.setWorkspaceView(b.getAttribute('data-ws-view'));
          FS.App.renderCurrentTab();
        };
      });

      if (document.getElementById('hm-dash-month')) {
        document.getElementById('hm-dash-month').onchange = function(e) {
          dashPeriod = e.target.value || FS.curPeriod();
          FS.SomityHome.render(container, state);
        };
      }
      if (document.getElementById('hm-open-repcenter')) {
        document.getElementById('hm-open-repcenter').onclick = function() {
          if (FS.Reports && FS.Reports.openReportCenterModal) FS.Reports.openReportCenterModal(state);
        };
      }
      if (document.getElementById('btn-wa-all-due')) {
        document.getElementById('btn-wa-all-due').onclick = function() {
          var lines = ['*' + (state.settings.name || 'সমিতি') + ' — বকেয়া তালিকা (' + FS.toBn(c.period) + ')*'];
          c.defaulters.forEach(function(item, i) {
            lines.push(FS.toBn(i + 1) + '. ' + item.member.name + ' (#' + FS.padMemberNo(item.member.member_no) + ') — ' + FS.taka(item.due));
          });
          var totDue = c.defaulters.reduce(function(a, x) { return a + x.due; }, 0);
          lines.push('মোট বকেয়া: ' + FS.taka(totDue));
          FS.UI.sendFreeWhatsApp('', lines.join('\n'));
        };
      }
      if (document.getElementById('hm-go-pol')) {
        document.getElementById('hm-go-pol').onclick = function() { FS.MembersPolicy.setSubTab('policy'); FS.App.switchTab('somity'); };
      }
      if (document.getElementById('hm-go-reqs')) {
        document.getElementById('hm-go-reqs').onclick = function() { FS.MembersPolicy.setSubTab('members'); FS.App.switchTab('somity'); };
      }
      if (document.getElementById('hm-go-mc')) {
        document.getElementById('hm-go-mc').onclick = function() {
          if (FS.Governance) FS.Governance.setSubView('mc');
          FS.Ledger.setSubTab('gov');
          FS.App.switchTab('ledger');
        };
      }
      if (document.getElementById('hm-go-wf')) {
        document.getElementById('hm-go-wf').onclick = function() {
          FS.Ledger.setSubTab('welfare');
          FS.App.switchTab('ledger');
        };
      }
      if (document.getElementById('hm-go-loanreqs')) {
        document.getElementById('hm-go-loanreqs').onclick = function() { FS.Ledger.setSubTab('loans'); FS.App.switchTab('ledger'); };
      }
      if (document.getElementById('hm-go-myguar')) {
        document.getElementById('hm-go-myguar').onclick = function() {
          if (state.role !== 'member' && typeof FS.setWorkspaceView === 'function') FS.setWorkspaceView('member');
          FS.Ledger.setSubTab('my_loans');
          FS.App.switchTab('ledger');
        };
      }
      if (document.getElementById('qa-collect')) {
        document.getElementById('qa-collect').onclick = function() { FS.Ledger.openAddTxModal(state); };
      }
      if (document.getElementById('qa-bulk-collect')) {
        document.getElementById('qa-bulk-collect').onclick = function() {
          if (FS.Ledger && FS.Ledger.openBulkCollectModal) FS.Ledger.openBulkCollectModal(state);
        };
      }
      if (document.getElementById('qa-expense')) {
        document.getElementById('qa-expense').onclick = function() { FS.Ledger.openAddTxModal(state, '', 0, 'office_expense'); };
      }
      if (document.getElementById('qa-my-pb') && myMem && FS.MembersPolicy) {
        document.getElementById('qa-my-pb').onclick = function() { FS.MembersPolicy.openDigitalPassbook(state, myMem.member_id); };
      }
      if (document.getElementById('qa-my-prof') && myMem && FS.MembersPolicy) {
        document.getElementById('qa-my-prof').onclick = function() { FS.MembersPolicy.openSelfProfileModal(state, myMem.member_id); };
      }
      if (document.getElementById('hm-all-ledger')) {
        document.getElementById('hm-all-ledger').onclick = function() { FS.Ledger.setSubTab('tx'); FS.App.switchTab('ledger'); };
      }
      container.querySelectorAll('[data-hm-rcpt]').forEach(function(b) {
        b.onclick = function() {
          var tx = (state.ledger || []).find(function(x) { return x.tx_id === b.getAttribute('data-hm-rcpt'); });
          if (tx && FS.Reports) FS.Reports.openReceiptModal(state, tx);
        };
      });
      if (document.getElementById('qa-ledger')) {
        document.getElementById('qa-ledger').onclick = function() { FS.App.switchTab('ledger'); };
      }
      if (document.getElementById('qa-hub')) {
        document.getElementById('qa-hub').onclick = function() { FS.MembersPolicy.setSubTab('hub'); FS.App.switchTab('somity'); };
      }
      if (document.getElementById('hm-go-payreqs')) {
        document.getElementById('hm-go-payreqs').onclick = function() { FS.SmartPay.openAdminPayRequestsModal(state); };
      }
      if (document.getElementById('qa-self-pay')) {
        document.getElementById('qa-self-pay').onclick = function() { FS.SmartPay.openSelfPayModal(state); };
      }
      if (document.getElementById('qa-my-idcard') && myMem && FS.KycIdCard) {
        document.getElementById('qa-my-idcard').onclick = function() { FS.KycIdCard.openIdCardModal(state, myMem.member_id); };
      }
      if (document.getElementById('qa-my-kyc') && myMem && FS.KycIdCard) {
        document.getElementById('qa-my-kyc').onclick = function() { FS.KycIdCard.openKycModal(state, myMem.member_id); };
      }

      container.querySelectorAll('[data-qpay]').forEach(function(btn) {
        btn.onclick = function() {
          FS.Ledger.openAddTxModal(state, btn.getAttribute('data-qpay'), Number(btn.getAttribute('data-qamt')));
        };
      });

      container.querySelectorAll('[data-qsms]').forEach(function(btn) {
        btn.onclick = function() {
          var name = btn.getAttribute('data-qname');
          var due = Number(btn.getAttribute('data-qdue'));
          var phone = btn.getAttribute('data-qsms');
          var msg = 'আসসালামু আলাইকুম ' + name + ', "' + (state.settings.name || 'সমিতি') + '"-এর চলতি মাসের বকেয়া কিস্তি ' + FS.taka(due) + ' পরিশোধের অনুরোধ রইল।';
          FS.UI.openModal('১-ট্যাপ ফ্রি রিমাইন্ডার',
            '<div class="neo-inset" style="margin-bottom:12px;">' + FS.esc(msg) + '</div>' +
            '<div class="grid-2">' +
              '<button id="rm-sms" class="btn btn-blue">SMS পাঠান</button>' +
              '<button id="rm-wa" class="btn btn-green">WhatsApp পাঠান</button>' +
            '</div>',
            function() {
              document.getElementById('rm-sms').onclick = function() { FS.UI.sendFreeSms(phone, msg); };
              document.getElementById('rm-wa').onclick = function() { FS.UI.sendFreeWhatsApp(phone, msg); };
            }
          );
        };
      });
    }
  };
})(window);
