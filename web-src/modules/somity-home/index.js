(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  FS.LedgerCalc = {
    compute: function(state, targetPeriod) {
      var wallets = { cash: 0, bkash: 0, nagad: 0, bank: 0 };
      var memberSavings = {};
      var memberAdvanceCredit = {};
      var paidInPeriod = {};
      var totalSavings = 0;
      var totalFines = 0;
      var totalOfficeIn = 0;
      var totalOfficeOut = 0;
      var totalLoanDisbursed = 0;
      var totalLoanRepaid = 0;
      var totalDividend = 0;
      var period = targetPeriod || FS.curPeriod();
      var todayStr = FS.formatDateBn(Date.now());
      var todayCollected = 0;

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
            memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
            if (tx.period === period) {
              paidInPeriod[tx.member_id] = (paidInPeriod[tx.member_id] || 0) + amt;
              if (String(tx.is_advance) === 'yes') {
                memberAdvanceCredit[tx.member_id] = (memberAdvanceCredit[tx.member_id] || 0) + amt;
              }
            }
          }
          if (isToday) todayCollected += amt;
        } else if (t === 'withdraw') {
          wallets[acc] -= amt;
          totalSavings -= amt;
          if (tx.member_id) memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) - amt;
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
        } else if (t === 'loan_disburse') {
          wallets[acc] -= amt;
          totalLoanDisbursed += amt;
        } else if (t === 'loan_repay') {
          wallets[acc] += amt;
          totalLoanRepaid += amt;
          if (isToday) todayCollected += amt;
        } else if (t === 'dividend') {
          totalDividend += amt;
          if (tx.member_id) memberSavings[tx.member_id] = (memberSavings[tx.member_id] || 0) + amt;
        }
      });

      var activeLoansCount = 0;
      var totalLoansReceivable = 0;
      (state.loans || []).forEach(function(ln) {
        if (ln.status === 'active') {
          activeLoansCount++;
          var totalDue = Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100);
          totalLoansReceivable += Math.max(0, totalDue - Number(ln.paid_amount || 0));
        }
      });

      var liquidTotal = wallets.cash + wallets.bkash + wallets.nagad + wallets.bank;
      var loanCashNetOut = totalLoanDisbursed - totalLoanRepaid;
      var netProfit = totalFines + totalOfficeIn - totalOfficeOut - totalDividend;

      // Exact Double-Entry Identity:
      // Assets (Liquid Wallets + Net Loan Cash Out) === Equities (Member Savings + Undistributed Net Profit)
      var assetsSide = Math.round(liquidTotal + loanCashNetOut);
      var equitySide = Math.round(totalSavings + totalDividend + netProfit);
      var doubleEntryDiff = Math.abs(assetsSide - equitySide);
      var doubleEntryOk = doubleEntryDiff === 0;

      var totalFund = Math.round(liquidTotal + totalLoansReceivable);
      var activeMembers = (state.members || []).filter(function(m) { return m.status === 'active'; });
      var instAmt = Number((state.settings || {}).installment_amount || 500);
      var expectedMonthly = activeMembers.reduce(function(acc, m) {
        return acc + (Math.max(1, Number(m.shares || 1)) * instAmt);
      }, 0);

      var collectedMonthly = 0;
      var defaulters = [];
      var paidMembers = [];

      activeMembers.forEach(function(m) {
        var req = Math.max(1, Number(m.shares || 1)) * instAmt;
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
        totalLoansReceivable: Math.round(totalLoansReceivable),
        activeLoansCount: activeLoansCount,
        netProfit: Math.round(netProfit),
        todayCollected: Math.round(todayCollected),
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

  FS.SomityHome = {
    render: function(container, state) {
      var session = FS.Auth.getSession();
      var myUid = session && session.user ? session.user.user_id : '';
      var myMem = (state.members || []).find(function(m) { return m.user_id === myUid && m.status === 'active'; });
      var c = FS.LedgerCalc.compute(state);
      var mySavings = myMem ? (c.memberSavings[myMem.member_id] || 0) : 0;
      var isStaff = ['owner', 'admin', 'cashier', 'officer'].indexOf(state.role) !== -1;
      var isAdmin = ['owner', 'admin'].indexOf(state.role) !== -1;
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
              '<div class="muted">চলতি মাস (' + FS.toBn(c.period) + ')</div>' +
              '<div style="font-weight:700;font-size:16px;">মাসিক কিস্তি আদায়ের হার</div>' +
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
              '<div class="row-between" style="margin-top:4px;"><span class="muted">নিট মুনাফা (জরিমানা + আয় - ব্যয়)</span><strong style="color:var(--accent-green);">' + FS.taka(c.netProfit) + '</strong></div>' +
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

      // 5. Staff Quick Actions
      if (isStaff) {
        html +=
          '<div class="grid-2" style="margin-bottom:14px;">' +
            '<button id="qa-collect" class="btn btn-coral">' + FSIcons.svg('plus', 16) + ' কিস্তি / জমা এন্ট্রি</button>' +
            '<button id="qa-ledger" class="btn btn-gold">' + FSIcons.svg('ledger', 16) + ' পূর্ণ হিসাব ও রসিদ</button>' +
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
            '<span class="badge badge-coral">শেষ তারিখ: ' + FS.toBn((state.settings || {}).due_day || 10) + '</span>' +
          '</div>' +
          (c.defaulters.length === 0
            ? '<div class="neo-inset muted-center" style="color:var(--accent-green);font-weight:700;">সকল সদস্য চলতি মাসের কিস্তি পরিশোধ করেছেন ✓</div>'
            : c.defaulters.slice(0, isPro ? 60 : 8).map(function(item) {
                var m = item.member;
                return '<div class="matrix-row">' +
                  '<div>' +
                    '<div style="font-weight:700;">' + FS.esc(m.name) + ' <span class="muted">#' + FS.esc(m.member_no) + '</span></div>' +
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

      container.innerHTML = html;

      if (document.getElementById('hm-go-pol')) {
        document.getElementById('hm-go-pol').onclick = function() { FS.MembersPolicy.setSubTab('policy'); FS.App.switchTab('somity'); };
      }
      if (document.getElementById('hm-go-reqs')) {
        document.getElementById('hm-go-reqs').onclick = function() { FS.MembersPolicy.setSubTab('members'); FS.App.switchTab('somity'); };
      }
      if (document.getElementById('qa-collect')) {
        document.getElementById('qa-collect').onclick = function() { FS.Ledger.openAddTxModal(state); };
      }
      if (document.getElementById('qa-ledger')) {
        document.getElementById('qa-ledger').onclick = function() { FS.App.switchTab('ledger'); };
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
