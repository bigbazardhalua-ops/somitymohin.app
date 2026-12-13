(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var activeSub = 'tx';
  var txViewMode = 'history'; // 'history' | 'matrix'
  var walletFilter = 'all';
  var selectedPeriod = FS.curPeriod();
  var selectedCalDay = null;

  FS.Ledger = {
    setSubTab: function(sub) { activeSub = sub || 'tx'; },

    render: function(container, state) {
      var mods = (state.settings && state.settings.modules) || {};
      var isStaff = ['owner', 'admin', 'cashier', 'officer'].indexOf(state.role) !== -1;
      var isCashierPlus = ['owner', 'admin', 'cashier'].indexOf(state.role) !== -1;
      var isAdmin = ['owner', 'admin'].indexOf(state.role) !== -1;

      var tabs = [
        ['tx', 'কিস্তি ও জমা'],
        ['loans', 'ঋণ ও EMI'],
        ['calendar', 'ক্যালেন্ডার ও রিপোর্ট']
      ];
      if (mods.tan_somity) tabs.push(['tan', 'টান সমিতি']);
      if (mods.dps_fdr) tabs.push(['dpsfdr', 'DPS/FDR']);
      if (mods.officer_mode) tabs.push(['officer', 'Officer']);
      if (isAdmin) tabs.push(['audit', 'লভ্যাংশ ও অডিট']);

      if (!tabs.some(function(t) { return t[0] === activeSub; })) activeSub = 'tx';

      container.innerHTML =
        '<div class="seg-tabs">' +
          tabs.map(function(t) {
            return '<button class="seg-tab ' + (activeSub === t[0] ? 'active' : '') + '" data-lt="' + t[0] + '">' + t[1] + '</button>';
          }).join('') +
        '</div>' +
        '<div id="ledger-slot"></div>';

      container.querySelectorAll('[data-lt]').forEach(function(b) {
        b.onclick = function() {
          activeSub = b.getAttribute('data-lt');
          FS.Ledger.render(container, state);
        };
      });

      var slot = document.getElementById('ledger-slot');
      if (activeSub === 'tx') renderTransactionsAndMatrix(slot, state, isStaff, isAdmin);
      else if (activeSub === 'loans') renderLoans(slot, state, isStaff, isCashierPlus);
      else if (activeSub === 'calendar') renderCalendarAndReports(slot, state);
      else if (activeSub === 'tan') renderTanSomity(slot, state, isAdmin);
      else if (activeSub === 'dpsfdr') renderDpsFdr(slot, state, isStaff);
      else if (activeSub === 'officer') renderOfficerHandover(slot, state, isStaff);
      else renderDividendAndAudit(slot, state, isAdmin);
    },

    openAddTxModal: function(state, preMemberId, preAmt, preType) {
      var activeMems = (state.members || []).filter(function(m) { return m.status === 'active'; });
      var mods = (state.settings && state.settings.modules) || {};
      var defAmt = preAmt || (state.settings && state.settings.installment_amount) || 500;
      var defType = preType || 'installment';

      FS.UI.openModal('নতুন লেনদেন এন্ট্রি',
        '<label class="field-lbl">লেনদেনের ধরন</label>' +
        '<select id="tx-type" class="neo-select">' +
          '<option value="installment" ' + (defType === 'installment' ? 'selected' : '') + '>মাসিক/সাপ্তাহিক কিস্তি</option>' +
          '<option value="deposit" ' + (defType === 'deposit' ? 'selected' : '') + '>সাধারণ সঞ্চয় জমা</option>' +
          '<option value="fine" ' + (defType === 'fine' ? 'selected' : '') + '>বিলম্ব জরিমানা</option>' +
          '<option value="withdraw" ' + (defType === 'withdraw' ? 'selected' : '') + '>সঞ্চয় উত্তোলন</option>' +
          (mods.office_finance !== false
            ? '<option value="office_income" ' + (defType === 'office_income' ? 'selected' : '') + '>সমিতির অফিস আয় (ভর্তি ফি/অন্যান্য)</option>' +
              '<option value="office_expense" ' + (defType === 'office_expense' ? 'selected' : '') + '>সমিতির অফিস ব্যয় (চা/খাতা/ভাড়া)</option>'
            : '') +
        '</select>' +
        '<label class="field-lbl">সদস্য নির্বাচন</label>' +
        '<select id="tx-mem" class="neo-select">' +
          '<option value="">-- সমিতির অফিস খাত --</option>' +
          activeMems.map(function(m) {
            return '<option value="' + FS.esc(m.member_id) + '" ' + (m.member_id === preMemberId ? 'selected' : '') + '>' + FS.esc(m.name) + ' (#' + FS.esc(m.member_no) + ' • ' + FS.esc(m.area || 'সাধারণ') + ')</option>';
          }).join('') +
        '</select>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">টাকার পরিমাণ (৳)</label><input id="tx-amt" type="number" class="neo-input" value="' + defAmt + '" /></div>' +
          '<div><label class="field-lbl">মাধ্যম (ওয়ালেট)</label>' +
            '<select id="tx-acc" class="neo-select">' +
              '<option value="cash">নগদ (Cash)</option>' +
              '<option value="bkash">বিকাশ (bKash)</option>' +
              '<option value="nagad">নগদ অ্যাপ (Nagad)</option>' +
              '<option value="bank">ব্যাংক (Bank)</option>' +
            '</select></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">মাস / পিরিয়ড (YYYY-MM)</label><input id="tx-period" class="neo-input" value="' + FS.esc(selectedPeriod || FS.curPeriod()) + '" /></div>' +
          '<div style="display:flex;align-items:flex-end;padding-bottom:6px;">' +
            '<label class="row-gap" style="cursor:pointer;"><input type="checkbox" id="tx-adv" /> <span>অগ্রিম কিস্তি</span></label>' +
          '</div>' +
        '</div>' +
        '<label class="field-lbl">নোট / রেফারেন্স (ঐচ্ছিক)</label>' +
        '<input id="tx-note" class="neo-input" placeholder="যেমন: বিকাশ TrxID বা রসিদ নং" />' +
        '<button id="btn-tx-save" class="btn btn-coral" style="width:100%;margin-top:16px;">সেভ করুন ও রসিদ দেখুন</button>',
        function() {
          document.getElementById('btn-tx-save').onclick = async function() {
            var amt = Number(document.getElementById('tx-amt').value || 0);
            if (amt <= 0) return FS.UI.toast('সঠিক টাকার অঙ্ক দিন');
            var type = document.getElementById('tx-type').value;
            var mid = document.getElementById('tx-mem').value;
            if (['installment', 'deposit', 'withdraw'].indexOf(type) !== -1 && !mid) {
              return FS.UI.toast('সদস্যের জমা/উত্তোলনের জন্য সদস্য নির্বাচন করুন');
            }
            var session = FS.Auth.getSession();
            var payload = {
              type: type,
              member_id: mid,
              amount: amt,
              account_type: document.getElementById('tx-acc').value,
              period: document.getElementById('tx-period').value.trim() || FS.curPeriod(),
              is_advance: document.getElementById('tx-adv').checked,
              note: document.getElementById('tx-note').value.trim(),
              collected_by: (session && session.user) ? session.user.name : 'এডমিন'
            };
            var res = await FS.Sync.enqueue(FS.App.activeSomityId, 'ledger_add', payload);
            FS.UI.closeModal();
            FS.UI.toast(res.ok ? 'লেনদেন সেভ ও ডাবল-এন্ট্রি আপডেট ✓' : 'অফলাইন কিউতে জমা হয়েছে (নেট এলে সিঙ্ক হবে)');
            await FS.App.refreshActive(false);

            // Auto-open Instant PNG Receipt for the newest transaction!
            if (res.ok && res.state && res.state.ledger && res.state.ledger.length && FS.Reports) {
              var newest = res.state.ledger.slice().sort(function(a, b) { return Number(b.created_at) - Number(a.created_at); })[0];
              if (newest) FS.Reports.openReceiptModal(res.state, newest);
            }
          };
        }
      );
    }
  };

  /* ==================== 1. TRANSACTIONS & MONTHLY PAID/DUE MATRIX ==================== */
  function renderTransactionsAndMatrix(slot, state, isStaff, isAdmin) {
    var calc = FS.LedgerCalc.compute(state, selectedPeriod);
    var memMap = {};
    (state.members || []).forEach(function(m) { memMap[m.member_id] = m; });

    var html =
      '<div class="row-between" style="margin-bottom:10px;">' +
        '<div class="row-gap">' +
          '<button class="chip-btn ' + (txViewMode === 'history' ? 'active' : '') + '" data-txm="history">লেনদেন ইতিহাস</button>' +
          '<button class="chip-btn ' + (txViewMode === 'matrix' ? 'active' : '') + '" data-txm="matrix">মাসিক ম্যাট্রিক্স</button>' +
        '</div>' +
        (isStaff ? '<button id="btn-new-tx" class="btn btn-sm btn-coral">' + FSIcons.svg('plus', 15) + ' এন্ট্রি</button>' : '') +
      '</div>';

    if (txViewMode === 'matrix') {
      html +=
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:10px;">' +
            '<div><strong>মাসিক আদায় ম্যাট্রিক্স</strong><div class="muted">আদায়: ' + FS.toBn(calc.collectionPct) + '% (' + FS.taka(calc.collectedMonthly) + ' / ' + FS.taka(calc.expectedMonthly) + ')</div></div>' +
            '<input id="mat-period" type="month" class="neo-input" value="' + FS.esc(selectedPeriod) + '" style="width:148px;padding:7px 10px;font-size:12.5px;" />' +
          '</div>' +
          calc.defaulters.map(function(item) {
            var m = item.member;
            return '<div class="matrix-row">' +
              '<div><strong>' + FS.esc(m.name) + '</strong> <span class="muted">#' + FS.esc(m.member_no) + '</span>' +
              '<div class="muted">প্রদেয়: ' + FS.taka(item.required) + ' • বকেয়া: <strong style="color:var(--accent);">' + FS.taka(item.due) + '</strong></div></div>' +
              (isStaff ? '<button class="btn btn-sm btn-coral" data-mat-pay="' + FS.esc(m.member_id) + '" data-mat-amt="' + item.due + '">আদায়</button>' : '<span class="badge badge-coral">বকেয়া</span>') +
            '</div>';
          }).join('') +
          calc.paidMembers.map(function(item) {
            var m = item.member;
            return '<div class="matrix-row" style="opacity:0.85;">' +
              '<div><strong>' + FS.esc(m.name) + '</strong> <span class="muted">#' + FS.esc(m.member_no) + '</span>' +
              '<div class="muted">পরিশোধ: ' + FS.taka(item.paid) + (item.isAdvanceCovered ? ' • অগ্রিম সমন্বয়' : '') + '</div></div>' +
              '<span class="badge badge-green">পরিশোধিত ✓</span>' +
            '</div>';
          }).join('') +
        '</div>';
    } else {
      var list = (state.ledger || []).slice().sort(function(a, b) { return Number(b.created_at) - Number(a.created_at); });
      if (walletFilter !== 'all') {
        list = list.filter(function(t) { return t.account_type === walletFilter; });
      }
      html +=
        '<div class="chip-bar">' +
          [['all', 'সব মাধ্যম'], ['cash', 'নগদ'], ['bkash', 'বিকাশ'], ['nagad', 'নগদ অ্যাপ'], ['bank', 'ব্যাংক']].map(function(w) {
            return '<button class="chip-btn ' + (walletFilter === w[0] ? 'active' : '') + '" data-wf="' + w[0] + '">' + w[1] + '</button>';
          }).join('') +
        '</div>' +
        (list.length === 0
          ? '<div class="glass-card muted-center">এই ফিল্টারে এখনো কোনো লেনদেন এন্ট্রি হয়নি।</div>'
          : list.slice(0, 80).map(function(tx) {
              var m = memMap[tx.member_id];
              var isVoid = String(tx.is_voided) === 'yes';
              var isOut = ['withdraw', 'office_expense', 'loan_disburse'].indexOf(tx.type) !== -1;
              return '<div class="neo-card" style="' + (isVoid ? 'opacity:0.5;text-decoration:line-through;' : '') + '">' +
                '<div class="row-between">' +
                  '<div>' +
                    '<div style="font-weight:700;">' + FS.esc(m ? m.name : 'সমিতি অফিস') +
                      ' <span class="badge badge-blue">' + FS.esc(FS.TX_TYPE_LABELS[tx.type] || tx.type) + '</span>' +
                      (String(tx.is_advance) === 'yes' ? ' <span class="badge badge-coral">অগ্রিম</span>' : '') +
                    '</div>' +
                    '<div class="muted" style="margin-top:3px;">' + FS.formatDateBn(tx.created_at) + ' • ' + FS.esc(FS.WALLET_LABELS[tx.account_type] || tx.account_type) +
                      (tx.period ? ' • ' + FS.toBn(tx.period) : '') + (tx.note ? ' • ' + FS.esc(tx.note) : '') + '</div>' +
                  '</div>' +
                  '<div style="text-align:right;">' +
                    '<div style="font-weight:700;font-size:15.5px;color:' + (isOut ? 'var(--accent)' : 'var(--accent-green)') + ';">' + (isOut ? '- ' : '+ ') + FS.taka(tx.amount) + '</div>' +
                    '<div class="row-gap" style="justify-content:flex-end;margin-top:6px;">' +
                      (!isVoid ? '<button class="btn btn-sm" data-rcpt="' + FS.esc(tx.tx_id) + '">' + FSIcons.svg('receipt', 13) + ' রসিদ</button>' : '<span class="badge">বাতিলকৃত</span>') +
                      (isAdmin && !isVoid ? '<button class="btn btn-sm btn-danger" data-void="' + FS.esc(tx.tx_id) + '">Undo</button>' : '') +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>';
            }).join('')
        );
    }

    slot.innerHTML = html;

    slot.querySelectorAll('[data-txm]').forEach(function(b) {
      b.onclick = function() { txViewMode = b.getAttribute('data-txm'); renderTransactionsAndMatrix(slot, state, isStaff, isAdmin); };
    });
    slot.querySelectorAll('[data-wf]').forEach(function(b) {
      b.onclick = function() { walletFilter = b.getAttribute('data-wf'); renderTransactionsAndMatrix(slot, state, isStaff, isAdmin); };
    });
    if (document.getElementById('mat-period')) {
      document.getElementById('mat-period').onchange = function(e) {
        selectedPeriod = e.target.value || FS.curPeriod();
        renderTransactionsAndMatrix(slot, state, isStaff, isAdmin);
      };
    }
    if (document.getElementById('btn-new-tx')) {
      document.getElementById('btn-new-tx').onclick = function() { FS.Ledger.openAddTxModal(state); };
    }
    slot.querySelectorAll('[data-mat-pay]').forEach(function(b) {
      b.onclick = function() { FS.Ledger.openAddTxModal(state, b.getAttribute('data-mat-pay'), Number(b.getAttribute('data-mat-amt'))); };
    });
    slot.querySelectorAll('[data-rcpt]').forEach(function(b) {
      b.onclick = function() {
        var tx = (state.ledger || []).find(function(x) { return x.tx_id === b.getAttribute('data-rcpt'); });
        if (tx && FS.Reports) FS.Reports.openReceiptModal(state, tx);
      };
    });
    slot.querySelectorAll('[data-void]').forEach(function(b) {
      b.onclick = async function() {
        var txId = b.getAttribute('data-void');
        await FS.Sync.enqueue(FS.App.activeSomityId, 'ledger_void', { tx_id: txId, reason: 'এডমিন কর্তৃক বাতিল (Audit Undo)' });
        FS.UI.toast('লেনদেন বাতিল (Void) ও অডিট লগে সংরক্ষিত হয়েছে');
        FS.App.refreshActive(false);
      };
    });
  }

  /* ==================== 2. LOANS & EMI CALCULATOR ==================== */
  function renderLoans(slot, state, isStaff, isCashierPlus) {
    var calc = FS.LedgerCalc.compute(state);
    var memMap = {};
    (state.members || []).forEach(function(m) { memMap[m.member_id] = m; });
    var loans = (state.loans || []).slice().sort(function(a, b) { return Number(b.disbursed_at) - Number(a.disbursed_at); });

    slot.innerHTML =
      '<div class="row-between" style="margin-bottom:12px;">' +
        '<div><strong>ঋণ ও EMI ব্যবস্থাপনা (' + FS.toBn(loans.length) + ')</strong><div class="muted">মোট বকেয়া ঋণ: ' + FS.taka(calc.totalLoansReceivable) + '</div></div>' +
        (isCashierPlus ? '<button id="btn-new-loan" class="btn btn-sm btn-gold">' + FSIcons.svg('plus', 15) + ' ঋণ বিতরণ</button>' : '') +
      '</div>' +
      (loans.length === 0
        ? '<div class="glass-card muted-center">এখনো কোনো ঋণ বিতরণ করা হয়নি।</div>'
        : loans.map(function(ln) {
            var m = memMap[ln.member_id] || { name: ln.member_id, phone: '' };
            var totalDue = Math.round(Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100));
            var emi = Math.round(totalDue / Math.max(1, Number(ln.emi_count || 1)));
            var paid = Math.round(Number(ln.paid_amount || 0));
            var rem = Math.max(0, totalDue - paid);
            var pct = totalDue > 0 ? Math.min(100, Math.round((paid / totalDue) * 100)) : 0;
            return '<div class="neo-card">' +
              '<div class="row-between">' +
                '<strong>' + FS.esc(m.name) + '</strong>' +
                '<span class="badge ' + (ln.status === 'closed' ? 'badge-green' : 'badge-coral') + '">' + (ln.status === 'closed' ? 'পরিশোধিত ✓' : 'চলমান') + '</span>' +
              '</div>' +
              '<div class="muted" style="margin:5px 0 8px;">আসল: ' + FS.taka(ln.principal) + ' • মুনাফা: ' + FS.toBn(ln.profit_rate) + '% • মোট প্রদেয়: ' + FS.taka(totalDue) + ' • কিস্তি (EMI): <strong>' + FS.taka(emi) + '</strong></div>' +
              '<div class="neo-prog-track"><div class="neo-prog-fill" style="width:' + pct + '%;"></div></div>' +
              '<div class="row-between" style="margin-top:8px;">' +
                '<span class="muted">আদায়: ' + FS.taka(paid) + ' • বাকি: <strong style="color:var(--accent);">' + FS.taka(rem) + '</strong></span>' +
                (isStaff && ln.status === 'active'
                  ? '<button class="btn btn-sm btn-green" data-repay="' + FS.esc(ln.loan_id) + '" data-rmid="' + FS.esc(ln.member_id) + '" data-emi="' + Math.min(emi, rem) + '">কিস্তি আদায়</button>'
                  : '') +
              '</div>' +
            '</div>';
          }).join('')
      );

    if (document.getElementById('btn-new-loan')) {
      document.getElementById('btn-new-loan').onclick = function() {
        var activeMems = (state.members || []).filter(function(m) { return m.status === 'active'; });
        var mult = Number((state.settings || {}).max_loan_multiplier || 3);
        FS.UI.openModal('নতুন ঋণ বিতরণ ও EMI ক্যালকুলেটর',
          '<label class="field-lbl">সদস্য নির্বাচন</label>' +
          '<select id="ln-mem" class="neo-select">' +
            activeMems.map(function(m) {
              var sav = calc.memberSavings[m.member_id] || 0;
              return '<option value="' + FS.esc(m.member_id) + '">' + FS.esc(m.name) + ' (সঞ্চয়: ' + FS.taka(sav) + ' | সীমা: ' + FS.taka(sav * mult) + ')</option>';
            }).join('') +
          '</select>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">ঋণের আসল (৳)</label><input id="ln-prin" type="number" class="neo-input" value="10000" /></div>' +
            '<div><label class="field-lbl">মুনাফা / সার্ভিস চার্জ (%)</label><input id="ln-rate" type="number" class="neo-input" value="10" /></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">কিস্তির সংখ্যা (মাস)</label><input id="ln-emi" type="number" class="neo-input" value="10" /></div>' +
            '<div><label class="field-lbl">প্রদানের মাধ্যম</label><select id="ln-acc" class="neo-select"><option value="cash">নগদ</option><option value="bkash">বিকাশ</option><option value="bank">ব্যাংক</option></select></div>' +
          '</div>' +
          '<div id="ln-emi-preview" class="neo-inset" style="margin-top:10px;font-weight:700;"></div>' +
          '<button id="btn-ln-save" class="btn btn-coral" style="width:100%;margin-top:14px;">ঋণ অনুমোদন ও বিতরণ করুন</button>',
          function() {
            function updPrev() {
              var p = Number(document.getElementById('ln-prin').value || 0);
              var r = Number(document.getElementById('ln-rate').value || 0);
              var n = Math.max(1, Number(document.getElementById('ln-emi').value || 1));
              var tot = Math.round(p * (1 + r / 100));
              document.getElementById('ln-emi-preview').innerHTML =
                'মোট ফেরত: ' + FS.taka(tot) + ' • প্রতি কিস্তি (EMI): <span style="color:var(--accent);">' + FS.taka(Math.round(tot / n)) + '</span>';
            }
            ['ln-prin', 'ln-rate', 'ln-emi'].forEach(function(id) { document.getElementById(id).oninput = updPrev; });
            updPrev();

            document.getElementById('btn-ln-save').onclick = async function() {
              var prin = Number(document.getElementById('ln-prin').value || 0);
              if (prin <= 0) return FS.UI.toast('সঠিক ঋণের অঙ্ক দিন');
              var mid = document.getElementById('ln-mem').value;
              var acc = document.getElementById('ln-acc').value;
              await FS.Sync.enqueue(FS.App.activeSomityId, 'loan_create', {
                member_id: mid, principal: prin,
                profit_rate: Number(document.getElementById('ln-rate').value || 0),
                emi_count: Math.max(1, Number(document.getElementById('ln-emi').value || 10)),
                due_day: Number((state.settings || {}).due_day || 10)
              });
              await FS.Sync.enqueue(FS.App.activeSomityId, 'ledger_add', {
                member_id: mid, type: 'loan_disburse', amount: prin, account_type: acc,
                period: FS.curPeriod(), note: 'ঋণ বিতরণ'
              });
              FS.UI.closeModal();
              FS.UI.toast('ঋণ বিতরণ ও লেজার আপডেট সম্পন্ন ✓');
              FS.App.refreshActive(false);
            };
          }
        );
      };
    }

    slot.querySelectorAll('[data-repay]').forEach(function(b) {
      b.onclick = function() {
        var lid = b.getAttribute('data-repay');
        var mid = b.getAttribute('data-rmid');
        var defAmt = Number(b.getAttribute('data-emi') || 0);
        FS.UI.openModal('ঋণের কিস্তি (EMI) আদায়',
          '<label class="field-lbl">আদায়কৃত টাকা (৳)</label><input id="rp-amt" type="number" class="neo-input" value="' + defAmt + '" />' +
          '<label class="field-lbl">মাধ্যম</label><select id="rp-acc" class="neo-select"><option value="cash">নগদ</option><option value="bkash">বিকাশ</option><option value="nagad">নগদ অ্যাপ</option><option value="bank">ব্যাংক</option></select>' +
          '<button id="btn-rp-ok" class="btn btn-green" style="width:100%;margin-top:14px;">কিস্তি জমা দিন</button>',
          function() {
            document.getElementById('btn-rp-ok').onclick = async function() {
              var amt = Number(document.getElementById('rp-amt').value || 0);
              if (amt <= 0) return FS.UI.toast('সঠিক অঙ্ক দিন');
              await FS.Sync.enqueue(FS.App.activeSomityId, 'loan_repay', { loan_id: lid, amount: amt });
              await FS.Sync.enqueue(FS.App.activeSomityId, 'ledger_add', {
                member_id: mid, type: 'loan_repay', amount: amt, account_type: document.getElementById('rp-acc').value,
                period: FS.curPeriod(), note: 'ঋণের কিস্তি (' + lid + ')'
              });
              FS.UI.closeModal();
              FS.UI.toast('ঋণের কিস্তি আদায় সম্পন্ন ✓');
              FS.App.refreshActive(false);
            };
          }
        );
      };
    });
  }

  /* ==================== 3. CALENDAR REPORT & EXCEL / PDF EXPORTS ==================== */
  function renderCalendarAndReports(slot, state) {
    var parts = (selectedPeriod || FS.curPeriod()).split('-');
    var yr = Number(parts[0]) || new Date().getFullYear();
    var mo = Number(parts[1]) || (new Date().getMonth() + 1);
    var daysInMonth = new Date(yr, mo, 0).getDate();
    var firstDow = new Date(yr, mo - 1, 1).getDay();

    var dayTotals = {};
    var dayTxs = {};
    (state.ledger || []).forEach(function(t) {
      if (String(t.is_voided) === 'yes') return;
      var d = new Date(Number(t.created_at));
      if (d.getFullYear() === yr && (d.getMonth() + 1) === mo) {
        var dn = d.getDate();
        var isOut = ['withdraw', 'office_expense', 'loan_disburse'].indexOf(t.type) !== -1;
        dayTotals[dn] = (dayTotals[dn] || 0) + (isOut ? -Number(t.amount || 0) : Number(t.amount || 0));
        dayTxs[dn] = dayTxs[dn] || [];
        dayTxs[dn].push(t);
      }
    });

    var dayHeaders = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'].map(function(h) {
      return '<div class="cal-hdr">' + h + '</div>';
    }).join('');
    var blanks = '';
    for (var b = 0; b < firstDow; b++) blanks += '<div></div>';

    var cells = '';
    for (var day = 1; day <= daysInMonth; day++) {
      var has = !!dayTxs[day];
      var amt = dayTotals[day] || 0;
      cells += '<button type="button" class="cal-cell ' + (has ? 'has-tx' : '') + (selectedCalDay === day ? ' selected' : '') + '" data-cal-day="' + day + '">' +
        '<span class="cal-day-num">' + FS.toBn(day) + '</span>' +
        (has ? '<span class="cal-day-amt" style="color:' + (amt < 0 ? 'var(--accent)' : '#059669') + ';">' + FS.toBn(amt) + '</span>' : '') +
      '</button>';
    }

    var barItems = Object.keys(dayTotals).slice(-6).map(function(k) {
      return { label: FS.toBn(k) + ' তাং', value: Math.abs(dayTotals[k]) };
    });

    var selListHtml = '';
    if (selectedCalDay && dayTxs[selectedCalDay]) {
      var memMap = {};
      (state.members || []).forEach(function(m) { memMap[m.member_id] = m.name; });
      selListHtml = '<div class="neo-inset" style="margin-top:12px;">' +
        '<div style="font-weight:700;margin-bottom:6px;">' + FS.toBn(selectedCalDay + '/' + mo + '/' + yr) + ' তারিখের লেনদেন (' + FS.toBn(dayTxs[selectedCalDay].length) + 'টি)</div>' +
        dayTxs[selectedCalDay].map(function(t) {
          return '<div class="row-between" style="font-size:12.5px;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.18);">' +
            '<span>' + FS.esc(memMap[t.member_id] || 'অফিস') + ' (' + FS.esc(FS.TX_TYPE_LABELS[t.type] || t.type) + ')</span>' +
            '<strong>' + FS.taka(t.amount) + '</strong>' +
          '</div>';
        }).join('') +
      '</div>';
    }

    slot.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:8px;">' +
          '<strong>ক্যালেন্ডার রিপোর্ট (পঞ্জিকা)</strong>' +
          '<input id="cal-month" type="month" class="neo-input" value="' + FS.esc(selectedPeriod) + '" style="width:148px;padding:7px 10px;font-size:12.5px;" />' +
        '</div>' +
        '<div class="cal-grid">' + dayHeaders + blanks + cells + '</div>' +
        selListHtml +
      '</div>' +
      '<div class="neo-card">' +
        '<div style="font-weight:700;margin-bottom:8px;">সাম্প্রতিক দিনের লেনদেন চার্ট</div>' +
        FSCharts.renderBarChart(barItems) +
      '</div>' +
      '<div class="neo-card">' +
        '<div style="font-weight:700;margin-bottom:10px;">অফিশিয়াল রিপোর্ট ডাউনলোড ও প্রিন্ট</div>' +
        '<div class="grid-2">' +
          '<button id="btn-exp-xls" class="btn btn-green">' + FSIcons.svg('download', 15) + ' Excel (.xls)</button>' +
          '<button id="btn-exp-pdf" class="btn btn-blue">' + FSIcons.svg('receipt', 15) + ' PDF / প্রিন্ট</button>' +
        '</div>' +
      '</div>';

    document.getElementById('cal-month').onchange = function(e) {
      selectedPeriod = e.target.value || FS.curPeriod();
      selectedCalDay = null;
      renderCalendarAndReports(slot, state);
    };
    slot.querySelectorAll('[data-cal-day]').forEach(function(btn) {
      btn.onclick = function() {
        selectedCalDay = Number(btn.getAttribute('data-cal-day'));
        renderCalendarAndReports(slot, state);
      };
    });
    document.getElementById('btn-exp-xls').onclick = function() { FS.Reports.exportExcel(state); };
    document.getElementById('btn-exp-pdf').onclick = function() { FS.Reports.printStatementPdf(state); };
  }

  /* ==================== 4. TOGGLE MODULE: TAN SOMITY (TRANSPARENT DIGITAL DRAW) ==================== */
  function renderTanSomity(slot, state, isAdmin) {
    var draws = (state.schemes || []).filter(function(s) { return s.kind === 'tan_draw'; });
    var wonIds = draws.map(function(d) { return d.member_id; });
    var activeMems = (state.members || []).filter(function(m) { return m.status === 'active'; });
    var eligible = activeMems.filter(function(m) { return wonIds.indexOf(m.member_id) === -1; });
    var pot = activeMems.length * Number((state.settings || {}).installment_amount || 500);

    slot.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:10px;">' +
          '<div><h3 style="margin:0;">টান সমিতি (স্বচ্ছ ডিজিটাল ড্র)</h3>' +
          '<div class="muted">প্রতি পর্বের পট: ' + FS.taka(pot) + ' • বাকি যোগ্য সদস্য: ' + FS.toBn(eligible.length) + ' জন</div></div>' +
          (isAdmin && eligible.length ? '<button id="btn-run-tan" class="btn btn-sm btn-coral">' + FSIcons.svg('sparkles', 15) + ' ড্র চালান</button>' : '') +
        '</div>' +
        (draws.length === 0
          ? '<div class="muted-center">এখনো কোনো পর্বের ড্র হয়নি। এডমিন "ড্র চালান" চাপলে স্বচ্ছ হ্যাশসহ বিজয়ী নির্ধারিত হবেন।</div>'
          : draws.map(function(d, idx) {
              var meta = {}; try { meta = JSON.parse(d.meta_json || '{}'); } catch (e) {}
              return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
                '<div><strong>পর্ব ' + FS.toBn(idx + 1) + ': ' + FS.esc(d.title) + '</strong>' +
                '<div class="muted">' + FS.formatDateBn(d.created_at) + ' • যাচাই কোড: <strong>' + FS.esc(meta.hash || '-') + '</strong></div></div>' +
                '<span class="badge badge-green">' + FS.taka(d.amount) + '</span>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    if (document.getElementById('btn-run-tan')) {
      document.getElementById('btn-run-tan').onclick = async function() {
        var winner = eligible[Math.floor(Math.random() * eligible.length)];
        var roundNo = draws.length + 1;
        var verifyHash = 'TAN-R' + roundNo + '-' + Date.now().toString(36).toUpperCase().slice(-5);
        await FS.Sync.enqueue(FS.App.activeSomityId, 'scheme_upsert', {
          kind: 'tan_draw', title: winner.name, member_id: winner.member_id,
          amount: pot, meta: { round: roundNo, hash: verifyHash }
        });
        await FS.Sync.enqueue(FS.App.activeSomityId, 'chat_send', {
          channel: 'announcements',
          text: 'টান সমিতি পর্ব ' + FS.toBn(roundNo) + ' বিজয়ী: ' + winner.name + ' (' + FS.taka(pot) + ')। স্বচ্ছ যাচাই কোড: ' + verifyHash,
          is_pinned: true
        });
        FS.UI.toast('পর্ব ' + FS.toBn(roundNo) + ' বিজয়ী: ' + winner.name);
        FS.App.refreshActive(false);
      };
    }
  }

  /* ==================== 5. TOGGLE MODULE: DPS & FDR ==================== */
  function renderDpsFdr(slot, state, isStaff) {
    var list = (state.schemes || []).filter(function(s) { return s.kind === 'dps' || s.kind === 'fdr'; });
    var memMap = {};
    (state.members || []).forEach(function(m) { memMap[m.member_id] = m.name; });

    slot.innerHTML =
      '<div class="row-between" style="margin-bottom:12px;">' +
        '<strong>DPS ও FDR আমানত (' + FS.toBn(list.length) + ')</strong>' +
        (isStaff ? '<button id="btn-add-scheme" class="btn btn-sm btn-gold">+ নতুন DPS / FDR</button>' : '') +
      '</div>' +
      (list.length === 0
        ? '<div class="glass-card muted-center">কোনো DPS বা FDR চালু নেই।</div>'
        : list.map(function(sc) {
            var meta = {}; try { meta = JSON.parse(sc.meta_json || '{}'); } catch (e) {}
            var maturity = Math.round(Number(sc.amount || 0) * (1 + (Number(meta.rate || 0) / 100) * Number(meta.years || 1)));
            return '<div class="neo-card row-between">' +
              '<div><strong>' + FS.esc(sc.title) + '</strong> <span class="badge badge-blue">' + sc.kind.toUpperCase() + '</span>' +
              '<div class="muted">' + FS.esc(memMap[sc.member_id] || '') + ' • মেয়াদ: ' + FS.toBn(meta.years || 1) + ' বছর • মুনাফা: ' + FS.toBn(meta.rate || 0) + '%</div></div>' +
              '<div style="text-align:right;"><strong style="color:var(--accent-green);">' + FS.taka(sc.amount) + '</strong><div class="muted">মেয়াদান্তে: ' + FS.taka(maturity) + '</div></div>' +
            '</div>';
          }).join('')
      );

    if (document.getElementById('btn-add-scheme')) {
      document.getElementById('btn-add-scheme').onclick = function() {
        var activeMems = (state.members || []).filter(function(m) { return m.status === 'active'; });
        FS.UI.openModal('নতুন DPS / FDR যুক্ত করুন',
          '<label class="field-lbl">ধরন</label><select id="sc-kind" class="neo-select"><option value="dps">DPS (মেয়াদি কিস্তি সঞ্চয়)</option><option value="fdr">FDR (এককালীন স্থায়ী আমানত)</option></select>' +
          '<label class="field-lbl">সদস্য</label><select id="sc-mem" class="neo-select">' +
            activeMems.map(function(m) { return '<option value="' + FS.esc(m.member_id) + '">' + FS.esc(m.name) + '</option>'; }).join('') +
          '</select>' +
          '<label class="field-lbl">শিরোনাম</label><input id="sc-title" class="neo-input" placeholder="যেমন: ৫ বছর মেয়াদি DPS" />' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">মূল অঙ্ক (৳)</label><input id="sc-amt" type="number" class="neo-input" value="5000" /></div>' +
            '<div><label class="field-lbl">মেয়াদ (বছর)</label><input id="sc-yrs" type="number" class="neo-input" value="3" /></div>' +
          '</div>' +
          '<label class="field-lbl">বার্ষিক মুনাফার হার (%)</label><input id="sc-rate" type="number" class="neo-input" value="8" />' +
          '<button id="btn-sc-save" class="btn btn-coral" style="width:100%;margin-top:14px;">সেভ করুন</button>',
          function() {
            document.getElementById('btn-sc-save').onclick = async function() {
              await FS.Sync.enqueue(FS.App.activeSomityId, 'scheme_upsert', {
                kind: document.getElementById('sc-kind').value,
                member_id: document.getElementById('sc-mem').value,
                title: document.getElementById('sc-title').value.trim() || 'DPS/FDR আমানত',
                amount: Number(document.getElementById('sc-amt').value || 0),
                meta: { years: Number(document.getElementById('sc-yrs').value || 1), rate: Number(document.getElementById('sc-rate').value || 0) }
              });
              FS.UI.closeModal(); FS.UI.toast('DPS/FDR যুক্ত হয়েছে ✓'); FS.App.refreshActive(false);
            };
          }
        );
      };
    }
  }

  /* ==================== 6. TOGGLE MODULE: FIELD OFFICER COLLECTION & HANDOVER ==================== */
  function renderOfficerHandover(slot, state, isStaff) {
    var byCollector = {};
    (state.ledger || []).forEach(function(t) {
      if (String(t.is_voided) === 'yes') return;
      if (['installment', 'deposit', 'fine', 'loan_repay'].indexOf(t.type) === -1) return;
      var col = t.collected_by || 'এডমিন';
      byCollector[col] = (byCollector[col] || 0) + Number(t.amount || 0);
    });
    var handovers = (state.schemes || []).filter(function(s) { return s.kind === 'officer_handover'; });
    var handedBy = {};
    handovers.forEach(function(h) { handedBy[h.member_id] = (handedBy[h.member_id] || 0) + Number(h.amount || 0); });

    slot.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:10px;">' +
          '<div><h3 style="margin:0;">মাঠকর্মী (Officer) আদায় ও হ্যান্ডওভার</h3><div class="muted">কে কত টাকা তুলেছেন এবং ক্যাশিয়ারকে বুঝিয়ে দিয়েছেন</div></div>' +
          (isStaff ? '<button id="btn-add-ho" class="btn btn-sm btn-coral">+ হ্যান্ডওভার</button>' : '') +
        '</div>' +
        (Object.keys(byCollector).length === 0
          ? '<div class="muted-center">এখনো কোনো আদায় রেকর্ড হয়নি।</div>'
          : Object.keys(byCollector).map(function(name) {
              var col = byCollector[name];
              var ho = handedBy[name] || 0;
              var inHand = Math.max(0, col - ho);
              return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
                '<div><strong>' + FS.esc(name) + '</strong><div class="muted">মোট আদায়: ' + FS.taka(col) + ' • জমা দিয়েছেন: ' + FS.taka(ho) + '</div></div>' +
                '<span class="badge ' + (inHand > 0 ? 'badge-coral' : 'badge-green') + '">হাতে আছে: ' + FS.taka(inHand) + '</span>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    if (document.getElementById('btn-add-ho')) {
      document.getElementById('btn-add-ho').onclick = function() {
        var session = FS.Auth.getSession();
        var defName = (session && session.user) ? session.user.name : '';
        FS.UI.openModal('ক্যাশিয়ারের কাছে টাকা হস্তান্তর (Handover)',
          '<label class="field-lbl">মাঠকর্মী / আদায়কারীর নাম</label><input id="ho-name" class="neo-input" value="' + FS.esc(defName) + '" />' +
          '<label class="field-lbl">হস্তান্তরকৃত টাকার পরিমাণ (৳)</label><input id="ho-amt" type="number" class="neo-input" value="1000" />' +
          '<label class="field-lbl">গ্রহীতা / নোট</label><input id="ho-note" class="neo-input" placeholder="যেমন: ক্যাশিয়ার করিম ভাইয়ের কাছে বুঝিয়ে দেওয়া হলো" />' +
          '<button id="btn-ho-save" class="btn btn-green" style="width:100%;margin-top:14px;">হ্যান্ডওভার রেকর্ড করুন</button>',
          function() {
            document.getElementById('btn-ho-save').onclick = async function() {
              var amt = Number(document.getElementById('ho-amt').value || 0);
              if (amt <= 0) return FS.UI.toast('সঠিক পরিমাণ দিন');
              await FS.Sync.enqueue(FS.App.activeSomityId, 'scheme_upsert', {
                kind: 'officer_handover',
                member_id: document.getElementById('ho-name').value.trim(),
                title: document.getElementById('ho-note').value.trim() || 'ক্যাশ হ্যান্ডওভার',
                amount: amt
              });
              FS.UI.closeModal(); FS.UI.toast('হ্যান্ডওভার রেকর্ড সম্পন্ন ✓'); FS.App.refreshActive(false);
            };
          }
        );
      };
    }
  }

  /* ==================== 7. YEAR-END DIVIDEND DISTRIBUTOR & AUDIT LOG ==================== */
  function renderDividendAndAudit(slot, state, isAdmin) {
    var c = FS.LedgerCalc.compute(state);
    var totalShares = c.activeMembers.reduce(function(acc, m) { return acc + Math.max(1, Number(m.shares || 1)); }, 0) || 1;
    var suggestedPerShare = Math.max(0, Math.floor(c.netProfit / totalShares));
    var logs = (state.audit || []).slice().reverse().slice(0, 35);

    slot.innerHTML =
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">বছর শেষে শেয়ার লভ্যাংশ বণ্টন</h3>' +
        '<div class="neo-inset" style="margin-bottom:10px;">' +
          '<div class="row-between"><span>বণ্টনযোগ্য নিট মুনাফা</span><strong>' + FS.taka(c.netProfit) + '</strong></div>' +
          '<div class="row-between" style="margin-top:4px;"><span>মোট সক্রিয় শেয়ার</span><strong>' + FS.toBn(totalShares) + ' টি</strong></div>' +
          '<div class="row-between" style="margin-top:4px;"><span>প্রতি শেয়ারে সম্ভাব্য লভ্যাংশ</span><strong style="color:var(--accent-green);">' + FS.taka(suggestedPerShare) + '</strong></div>' +
        '</div>' +
        (isAdmin
          ? '<div class="row-gap">' +
              '<input id="div-per-share" type="number" class="neo-input" style="flex:1;" value="' + suggestedPerShare + '" placeholder="প্রতি শেয়ারে ৳" />' +
              '<button id="btn-div-run" class="btn btn-gold">সব সদস্যকে বণ্টন করুন</button>' +
            '</div>'
          : '') +
      '</div>' +
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">অডিট ও সুরক্ষা লগ (' + FS.toBn(logs.length) + ')</h3>' +
        (logs.length === 0
          ? '<div class="muted-center">কোনো অডিট লগ নেই</div>'
          : logs.map(function(a) {
              return '<div class="neo-inset" style="margin-bottom:6px;font-size:12px;">' +
                '<div class="row-between"><strong>' + FS.esc(a.action) + '</strong><span class="muted">' + FS.formatDateBn(a.created_at) + '</span></div>' +
                '<div class="muted">' + FS.esc(a.actor_name) + ' • টার্গেট: ' + FS.esc(a.target_id || '-') + '</div>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    if (document.getElementById('btn-div-run')) {
      document.getElementById('btn-div-run').onclick = async function() {
        var ps = Number(document.getElementById('div-per-share').value || 0);
        if (ps <= 0) return FS.UI.toast('প্রতি শেয়ারের লভ্যাংশ ০-এর বেশি দিন');
        await FS.Sync.enqueue(FS.App.activeSomityId, 'dividend_distribute', { per_share_amount: ps, period: FS.curPeriod() });
        FS.UI.toast('সকল সক্রিয় সদস্যের অ্যাকাউন্টে শেয়ার অনুযায়ী লভ্যাংশ যোগ হয়েছে ✓');
        FS.App.refreshActive(false);
      };
    }
  }
})(window);
