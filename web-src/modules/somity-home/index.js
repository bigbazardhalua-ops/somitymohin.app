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
          if (tx.member_id) {
            memberPrincipal[tx.member_id] = (memberPrincipal[tx.member_id] || 0) + amt;
            memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
            var txPer = FS.normalizePeriod(tx.period);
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
          if (tx.member_id) {
            memberPrincipal[tx.member_id] = (memberPrincipal[tx.member_id] || 0) + amt;
            memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
          }
          if (isToday) todayCollected += amt;
        } else if (t === 'withdraw') {
          wallets[acc] -= amt;
          totalSavings -= amt;
          if (tx.member_id) {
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
          if (tx.member_id) {
            memberDividend[tx.member_id] = (memberDividend[tx.member_id] || 0) + amt;
            memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
          }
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

      var liquidTotal = wallets.cash + wallets.bkash + wallets.nagad + wallets.bank;
      var loanCashNetOut = totalLoanDisbursed - totalLoanRepaid;
      var payableCashNetIn = totalLoanTaken - totalLoanTakenRepaid;
      var assetNetInvested = totalAssetInvestOut - totalAssetReturnIn;
      var netProfit = totalFines + totalOfficeIn + totalInvestProfit - totalOfficeOut - totalInvestLoss - totalDividend;

      // Exact Double-Entry Identity:
      // Assets (Liquid Wallets + Net Loan Out + Net Capital Invested in Assets) === Opening Cash + Payables + Member Savings + Dividends + Net Profit
      var assetsSide = Math.round(liquidTotal + loanCashNetOut + assetNetInvested);
      var equitySide = Math.round(openingCash + payableCashNetIn + totalSavings + totalDividend + netProfit);
      var doubleEntryDiff = Math.abs(assetsSide - equitySide);
      var doubleEntryOk = doubleEntryDiff === 0;

      var totalFund = Math.round(liquidTotal + totalLoansReceivable + Math.max(0, assetNetInvested));
      var activeMembers = (state.members || []).filter(function(m) { return m.status === 'active'; });
      var instAmt = Number((state.settings || {}).installment_amount || 500);
      var expectedMonthly = activeMembers.reduce(function(acc, m) {
        var r = FS.SmartPay ? FS.SmartPay.getRateForMonth(state, m, period) : (Math.max(1, Number(m.shares || 1)) * instAmt);
        return acc + r;
      }, 0);

      var collectedMonthly = 0;
      var defaulters = [];
      var paidMembers = [];

      activeMembers.forEach(function(m) {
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
      var mySavings = myMem ? (c.memberSavings[myMem.member_id] || 0) : 0;
      var isStaff = FS.hasPerm(state, 'can_collect');
      var isAdmin = FS.hasPerm(state, 'can_approve_members');
      var isHubUser = state.role !== 'member';
      var isPro = FS.getUiMode() === 'pro';

      var pinned = (state.chat || []).filter(function(m) { return m.is_pinned === 'yes'; }).slice(-1)[0];
      var latestPolVer = (state.policies || []).length || 1;
      var myAck = (state.policy_acks || []).some(function(a) { return a.user_id === myUid && Number(a.policy_version) === latestPolVer; });

      var html = '';

      // 1. Pinned Official Notice Banner
      if (pinned) {
        html += '<div class="glass-card" style="border-left:4px solid var(--accent);padding:12px 14px;">' +
          '<div class="row-between"><span class="badge badge-coral">পিন্ড নোটিশ</span><span class="muted">' + FS.formatDateBn(pinned.created_at) + '</span></div>' +
          '<div style="margin-top:6px;font-weight:700;">' + FS.esc(pinned.text) + '</div>' +
        '</div>';
      }

      // 2. Policy Ack & Pending Join Requests Alerts
      if (!myAck) {
        html += '<div class="glass-card row-between" style="padding:11px 14px;">' +
          '<div><strong>নীতিমালা (v' + FS.toBn(latestPolVer) + ') সম্মতি বাকি</strong><div class="muted">পড়ে "আমি একমত" বাটনে ট্যাপ করুন</div></div>' +
          '<button id="hm-go-pol" class="btn btn-sm btn-coral">দেখুন</button>' +
        '</div>';
      }
      var pendingPayReqs = (state.payment_requests || []).filter(function(r) { return r.status === 'pending'; });
      if (isStaff && pendingPayReqs.length > 0) {
        html += '<div class="glass-card row-between" style="border-left:4px solid #10B981;padding:11px 14px;">' +
          '<div><strong>' + FS.toBn(pendingPayReqs.length) + 'টি সেল্ফ পেমেন্ট রিকোয়েস্ট</strong><div class="muted">যাচাই করে ১-ক্লিকে অনুমোদন করুন</div></div>' +
          '<button id="hm-go-payreqs" class="btn btn-sm btn-green">দেখুন</button>' +
        '</div>';
      }
      if (isAdmin && (state.join_requests || []).length > 0) {
        html += '<div class="glass-card row-between" style="padding:11px 14px;">' +
          '<div><strong>' + FS.toBn(state.join_requests.length) + ' জন নতুন যোগদানের আবেদন</strong><div class="muted">সদস্য ট্যাবে অ্যাপ্রুভ করুন</div></div>' +
          '<button id="hm-go-reqs" class="btn btn-sm btn-blue">অ্যাপ্রুভ</button>' +
        '</div>';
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
          (isPro ?
            '<div class="neo-inset" style="margin-top:10px;font-size:12.5px;">' +
              '<div class="row-between"><span class="muted">আজকের মোট আদায়</span><strong>' + FS.taka(c.todayCollected) + '</strong></div>' +
              '<div class="row-between" style="margin-top:4px;"><span class="muted">চলমান ঋণ (' + FS.toBn(c.activeLoansCount) + 'টি) বকেয়া</span><strong>' + FS.taka(c.totalLoansReceivable) + '</strong></div>' +
              '<div class="row-between" style="margin-top:4px;"><span class="muted">বিনিয়োগকৃত মূলধন (FDR/জমি/প্রকল্প)</span><strong>' + FS.taka(c.assetNetInvested) + '</strong></div>' +
              '<div class="row-between" style="margin-top:4px;"><span class="muted">সমিতির দেনা (Loan Payable)</span><strong style="color:var(--accent);">' + FS.taka(c.totalLoansPayable) + '</strong></div>' +
              '<div class="row-between" style="margin-top:4px;"><span class="muted">বণ্টনযোগ্য নিট মুনাফা</span><strong style="color:var(--accent-green);">' + FS.taka(c.netProfit) + '</strong></div>' +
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
          '<div class="row-between"><span style="font-weight:700;">১২ মাসের বার্ষিক জমা (' + FS.toBn(selYear) + ')</span><button id="hm-open-repcenter" class="btn btn-sm btn-gold">রিপোর্ট কেন্দ্র</button></div>' +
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
        '<details class="neo-fold">' +
          '<summary><span>আর্থিক সামারি হাব (বিনিয়োগ, লাভ-ক্ষতি ও ঋণ)</span><span class="muted">বিস্তারিত ▾</span></summary>' +
          '<div class="fold-body" style="padding-top:10px;font-size:12.5px;">' +
            '<div class="row-between" style="padding:4px 0;"><span class="muted">মোট বিনিয়োগ (প্রকল্প + FDR + জমি)</span><strong>' + FS.taka(c.assetNetInvested) + '</strong></div>' +
            '<div class="row-between" style="padding:4px 0;"><span class="muted">সমিতির ঋণ পাওনা (Given)</span><strong style="color:var(--accent-blue);">' + FS.taka(c.totalLoansReceivable) + '</strong></div>' +
            '<div class="row-between" style="padding:4px 0;"><span class="muted">সমিতির ঋণ দেনা (Taken)</span><strong style="color:var(--accent);">' + FS.taka(c.totalLoansPayable) + '</strong></div>' +
            '<div class="row-between" style="padding:4px 0;"><span class="muted">বিনিয়োগ ও অন্যান্য আয়</span><strong style="color:var(--accent-green);">' + FS.taka(c.totalOfficeIn + c.totalInvestProfit + c.totalFines) + '</strong></div>' +
            '<div class="row-between" style="padding:4px 0;"><span class="muted">অফিস ব্যয় ও ক্ষতি</span><strong style="color:var(--accent);">' + FS.taka(c.totalOfficeOut + c.totalInvestLoss) + '</strong></div>' +
            '<div class="row-between" style="padding:4px 0;border-top:1px solid rgba(148,163,184,0.2);margin-top:4px;"><strong>বণ্টনযোগ্য নিট লাভ</strong><strong style="color:var(--accent-green);">' + FS.taka(c.netProfit) + '</strong></div>' +
          '</div>' +
        '</details>';

      // 5. Role-Specific Quick Actions (Tier 2 Owner / Tier 3 Delegated Staff / Tier 4 Member)
      var appCfg = FS.Auth.getAppConfig();
      if (appCfg.broadcast_notice) {
        html = '<div class="broadcast-strip"><strong>সিস্টেম নোটিশ: </strong>' + FS.esc(appCfg.broadcast_notice) + '</div>' + html;
      }
      if (isHubUser) {
        html +=
          '<div class="grid-2" style="margin-bottom:10px;">' +
            (isStaff
              ? '<button id="qa-collect" class="btn btn-coral">' + FSIcons.svg('plus', 16) + ' কিস্তি / জমা এন্ট্রি</button>'
              : '<button id="qa-ledger" class="btn btn-blue">' + FSIcons.svg('ledger', 16) + ' হিসাব ও অডিট</button>') +
            (isStaff
              ? '<button id="qa-expense" class="btn btn-blue">− খরচ / ব্যয় এন্ট্রি</button>'
              : '<button id="qa-hub" class="btn btn-gold">' + FSIcons.svg('settings', 16) + ' আমার দায়িত্ব</button>') +
          '</div>' +
          (isStaff
            ? '<button id="qa-hub" class="btn btn-gold" style="width:100%;margin-bottom:14px;">' + FSIcons.svg('settings', 16) + (state.role === 'owner' ? ' সমিতি অ্যাডমিন কমান্ড হাব' : ' আমার বরাদ্দকৃত দায়িত্ব হাব') + '</button>'
            : '');
      } else {
        html +=
          '<div class="neo-card" style="padding:13px;">' +
            '<div class="row-between" style="margin-bottom:8px;">' +
              '<div><strong>আমার সদস্য পোর্টাল</strong><div class="muted">কিস্তি পাঠান, ID কার্ড, KYC ও পাসবই</div></div>' +
              '<span class="badge badge-blue">স্তর ৪</span>' +
            '</div>' +
            (myMem && FS.SmartPay ? (function() {
              var ms = FS.SmartPay.computeMemberStatus(state, myMem);
              return '<div class="neo-inset" style="margin-bottom:9px;font-size:12px;">' +
                '<div class="row-between"><span>পরিশোধিত মাস:</span><strong>' + FS.esc(ms.paidThroughLabel) + '</strong></div>' +
                (ms.initialDepositRequired > 0 ? '<div class="row-between" style="margin-top:3px;"><span>প্রাথমিক জমা:</span><strong>' + FS.taka(ms.initialDepositPaid) + ' / ' + FS.taka(ms.initialDepositRequired) + '</strong></div>' : '') +
                '<div class="row-between" style="margin-top:3px;"><span>অবস্থা:</span><strong style="color:' + (ms.dueAmount > 0 ? 'var(--accent)' : 'var(--accent-green)') + ';">' +
                  (ms.dueAmount > 0 ? ('বকেয়া ' + FS.taka(ms.dueAmount) + ' (' + FS.toBn(ms.dueMonths) + ' মাস)') : (ms.advanceAmount > 0 ? ('অগ্রিম ' + FS.taka(ms.advanceAmount) + ' (' + FS.toBn(ms.advanceMonths) + ' মাস)') : 'হালনাগাদ ✓')) +
                '</strong></div>' +
              '</div>';
            })() : '') +
            '<button id="qa-self-pay" class="btn btn-coral" style="width:100%;margin-bottom:8px;">' + FSIcons.svg('plus', 15) + ' আমি কিস্তি পাঠিয়েছি (পেমেন্ট রিকোয়েস্ট)</button>' +
            '<div class="grid-2">' +
              '<button id="qa-my-idcard" class="btn btn-sm btn-gold">আমার ID কার্ড</button>' +
              '<button id="qa-my-kyc" class="btn btn-sm btn-blue">আমার KYC ও পাসবই</button>' +
            '</div>' +
          '</div>';
      }

      // 5.5 High-Due Priority Alert (Multi-Month Arrears)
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

      // 6. Morning Daily Collection & Defaulter List with 1-Tap Collect + Free SMS/WhatsApp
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

      // 7. Recent Transactions & Expenses Feed (Latest 6 Entries directly on Home Page!)
      var memNameMap = {};
      (state.members || []).forEach(function(m) { memNameMap[m.member_id] = m.name; });
      var recentTxs = (state.ledger || []).filter(function(t) { return String(t.is_voided) !== 'yes'; })
        .sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); })
        .slice(0, 6);

      html +=
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:10px;">' +
            '<div>' +
              '<div style="font-weight:700;">সাম্প্রতিক লেনদেন ও খরচের বিবরণী</div>' +
              '<div class="muted">সর্বশেষ ' + FS.toBn(recentTxs.length) + 'টি এন্ট্রি (কিস্তি, আয়, ব্যয় ও ঋণ)</div>' +
            '</div>' +
            '<button id="hm-all-ledger" class="btn btn-sm btn-gold">সব দেখুন →</button>' +
          '</div>' +
          (recentTxs.length === 0
            ? '<div class="neo-inset muted-center">এখনো কোনো লেনদেন বা খরচ এন্ট্রি হয়নি।</div>'
            : recentTxs.map(function(tx) {
                var isOut = ['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'transfer_out', 'asset_invest', 'invest_loss'].indexOf(tx.type) !== -1;
                var actorName = tx.member_id ? (memNameMap[tx.member_id] || tx.member_id) : 'সমিতি অফিস';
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
      if (document.getElementById('qa-collect')) {
        document.getElementById('qa-collect').onclick = function() { FS.Ledger.openAddTxModal(state); };
      }
      if (document.getElementById('qa-expense')) {
        document.getElementById('qa-expense').onclick = function() { FS.Ledger.openAddTxModal(state, '', 0, 'office_expense'); };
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
