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
      // Clean 2-Tab Personal View for Regular Members OR Admins in 'আমার সদস্য ভিউ'
      if (FS.isMemberViewActive(state)) {
        if (activeSub !== 'my_passbook' && activeSub !== 'my_loans') activeSub = 'my_passbook';
        var returnAdminBar = state.role !== 'member'
          ? '<div class="glass-card row-between" style="padding:9px 12px;margin-bottom:10px;border-left:4px solid var(--accent-blue);">' +
              '<span style="font-size:12.5px;font-weight:700;">আমার সদস্য ভিউ চালু আছে</span>' +
              '<button id="btn-lg-back-admin" class="btn btn-sm btn-coral">অ্যাডমিন প্যানেল</button>' +
            '</div>'
          : '';
        container.innerHTML =
          returnAdminBar +
          '<div class="seg-tabs">' +
            '<button class="seg-tab ' + (activeSub === 'my_passbook' ? 'active' : '') + '" data-lt="my_passbook">আমার পাসবই</button>' +
            '<button class="seg-tab ' + (activeSub === 'my_loans' ? 'active' : '') + '" data-lt="my_loans">আমার ঋণ</button>' +
          '</div>' +
          '<div id="ledger-slot"></div>';
        if (document.getElementById('btn-lg-back-admin')) {
          document.getElementById('btn-lg-back-admin').onclick = function() {
            FS.setWorkspaceView('admin');
            FS.Ledger.render(container, state);
          };
        }
        container.querySelectorAll('[data-lt]').forEach(function(b) {
          b.onclick = function() {
            activeSub = b.getAttribute('data-lt');
            FS.Ledger.render(container, state);
          };
        });
        var mSlot = document.getElementById('ledger-slot');
        if (activeSub === 'my_loans') renderMemberOwnLoans(mSlot, state);
        else renderMemberOwnPassbook(mSlot, state);
        return;
      }

      var mods = (state.settings && state.settings.modules) || {};
      var isStaff = FS.hasPerm(state, 'can_collect');
      var isCashierPlus = FS.hasPerm(state, 'can_manage_loans');
      var isAdmin = FS.hasPerm(state, 'can_void_ledger');
      var canAudit = FS.hasPerm(state, 'can_view_audit');
      var gFlags = (FS.Auth.getAppConfig().feature_flags) || {};

      var tabs = [
        ['tx', 'কিস্তি ও জমা'],
        ['loans', 'ঋণ ও হাওলাত'],
        ['bankinvest', 'ব্যাংক ও বিনিয়োগ'],
        ['gov', 'গভর্নেন্স'],
        ['calendar', 'ক্যালেন্ডার ও রিপোর্ট']
      ];
      if (mods.investments_land === false || gFlags.enable_investments === false) {
        tabs = tabs.filter(function(t) { return t[0] !== 'bankinvest'; });
      }
      if (mods.tan_somity && gFlags.enable_tan_somity !== false) tabs.push(['tan', 'টান সমিতি']);
      if (mods.dps_fdr && gFlags.enable_dps_fdr !== false) tabs.push(['dpsfdr', 'DPS/FDR']);
      if (mods.officer_mode && gFlags.enable_officer_mode !== false) tabs.push(['officer', 'Officer']);
      if (canAudit) tabs.push(['audit', 'লভ্যাংশ ও অডিট']);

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
      else if (activeSub === 'bankinvest' && FS.BankInvest) FS.BankInvest.render(slot, state);
      else if (activeSub === 'gov' && FS.Governance) FS.Governance.render(slot, state);
      else if (activeSub === 'calendar') renderCalendarAndReports(slot, state);
      else if (activeSub === 'tan') renderTanSomity(slot, state, isAdmin);
      else if (activeSub === 'dpsfdr') renderDpsFdr(slot, state, isStaff);
      else if (activeSub === 'officer') renderOfficerHandover(slot, state, isStaff);
      else renderDividendAndAudit(slot, state, isAdmin);
    },

    openBulkCollectModal: function(state, prePeriod) {
      var per = FS.normalizePeriod(prePeriod || FS.curPeriod());
      var lockedYrs = (state.settings && Array.isArray(state.settings.locked_years)) ? state.settings.locked_years : [];
      if (lockedYrs.indexOf(per.slice(0, 4)) !== -1) {
        return FS.UI.toast('অর্থবছর ' + FS.toBn(per.slice(0, 4)) + ' লক করা আছে!');
      }

      FS.UI.openModal('বাল্ক কিস্তি আদায় (মিটিং কালেকশন)',
        '<div class="grid-2">' +
          '<div><label class="field-lbl">আদায়ের মাস</label><input id="bkc-per" type="month" class="neo-input" value="' + FS.esc(per) + '" /></div>' +
          '<div><label class="field-lbl">ওয়ালেট মাধ্যম</label><select id="bkc-acc" class="neo-select"><option value="cash">নগদ (Cash)</option><option value="bkash">বিকাশ</option><option value="nagad">নগদ অ্যাপ</option><option value="bank">ব্যাংক</option></select></div>' +
        '</div>' +
        '<div class="row-between" style="margin:10px 0 6px;">' +
          '<label class="row-gap" style="cursor:pointer;font-weight:700;font-size:12.5px;"><input type="checkbox" id="bkc-all" checked /> <span>বকেয়া সবাইকে সিলেক্ট করুন</span></label>' +
          '<span id="bkc-sum-badge" class="badge badge-green">৳ ০</span>' +
        '</div>' +
        '<div id="bkc-list" style="max-height:44vh;overflow-y:auto;"></div>' +
        '<label class="field-lbl">সাধারণ নোট (ঐচ্ছিক)</label><input id="bkc-note" class="neo-input" value="মাসিক মিটিং কিস্তি আদায়" />' +
        '<button id="btn-bkc-save" class="btn btn-coral" style="width:100%;margin-top:12px;">নির্বাচিত কিস্তি একসাথে সেভ করুন</button>',
        function() {
          var currentRows = [];

          function recalcSummary() {
            var cnt = 0, sum = 0;
            currentRows.forEach(function(item) {
              var cb = document.getElementById('bkc-cb-' + item.mid);
              var inp = document.getElementById('bkc-amt-' + item.mid);
              if (cb && cb.checked && inp) {
                var v = Math.max(0, Number(inp.value || 0));
                if (v > 0) { cnt++; sum += v; }
              }
            });
            document.getElementById('bkc-sum-badge').textContent = FS.toBn(cnt) + ' জন • ' + FS.taka(sum);
            var btn = document.getElementById('btn-bkc-save');
            if (btn) btn.textContent = cnt > 0 ? ('নির্বাচিত ' + FS.toBn(cnt) + ' জনের কিস্তি সেভ করুন (' + FS.taka(sum) + ')') : 'অন্তত ১ জন সদস্য নির্বাচন করুন';
          }

          function drawRows() {
            var pVal = FS.normalizePeriod(document.getElementById('bkc-per').value || per);
            var calc = FS.LedgerCalc.compute(state, pVal);
            var box = document.getElementById('bkc-list');
            currentRows = calc.defaulters.map(function(d) {
              return { mid: d.member.member_id, name: d.member.name, no: FS.padMemberNo(d.member.member_no), due: d.due };
            });

            if (!currentRows.length) {
              box.innerHTML = '<div class="neo-inset muted-center" style="color:var(--accent-green);font-weight:700;">' + FS.toBn(pVal) + ' মাসের সকল সদস্যের কিস্তি ইতিমধ্যেই পরিশোধ হয়েছে ✓</div>';
              recalcSummary();
              return;
            }
            box.innerHTML = currentRows.map(function(r) {
              return '<div class="neo-inset row-between" style="margin-bottom:7px;padding:8px 10px;gap:8px;">' +
                '<label class="row-gap" style="flex:1;cursor:pointer;min-width:0;">' +
                  '<input type="checkbox" id="bkc-cb-' + FS.esc(r.mid) + '" checked />' +
                  '<div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong>' + FS.esc(r.name) + '</strong> <span class="muted">#' + FS.esc(r.no) + '</span></div>' +
                '</label>' +
                '<input id="bkc-amt-' + FS.esc(r.mid) + '" type="number" class="neo-input" value="' + r.due + '" style="width:94px;padding:6px 8px;font-size:13px;" />' +
              '</div>';
            }).join('');

            currentRows.forEach(function(r) {
              document.getElementById('bkc-cb-' + r.mid).onchange = recalcSummary;
              document.getElementById('bkc-amt-' + r.mid).oninput = recalcSummary;
            });
            recalcSummary();
          }

          document.getElementById('bkc-per').onchange = drawRows;
          document.getElementById('bkc-all').onchange = function(e) {
            var chk = !!e.target.checked;
            currentRows.forEach(function(r) {
              var cb = document.getElementById('bkc-cb-' + r.mid);
              if (cb) cb.checked = chk;
            });
            recalcSummary();
          };
          drawRows();

          document.getElementById('btn-bkc-save').onclick = async function() {
            var pVal = FS.normalizePeriod(document.getElementById('bkc-per').value || per);
            if (lockedYrs.indexOf(pVal.slice(0, 4)) !== -1) {
              return FS.UI.toast('অর্থবছর ' + FS.toBn(pVal.slice(0, 4)) + ' লক করা আছে!');
            }
            var acc = document.getElementById('bkc-acc').value;
            var note = document.getElementById('bkc-note').value.trim();
            var session = FS.Auth.getSession();
            var collector = (session && session.user) ? session.user.name : 'এডমিন';
            var ops = [];
            currentRows.forEach(function(r) {
              var cb = document.getElementById('bkc-cb-' + r.mid);
              var inp = document.getElementById('bkc-amt-' + r.mid);
              if (cb && cb.checked && inp) {
                var amt = Math.max(0, Number(inp.value || 0));
                if (amt > 0) {
                  ops.push({
                    kind: 'ledger_add',
                    payload: { type: 'installment', member_id: r.mid, amount: amt, account_type: acc, period: pVal, is_advance: false, note: note, collected_by: collector }
                  });
                }
              }
            });
            if (!ops.length) return FS.UI.toast('কমপক্ষে ১ জন সদস্য নির্বাচন করুন');
            var btn = document.getElementById('btn-bkc-save');
            btn.disabled = true; btn.textContent = 'সেভ হচ্ছে...';
            var res = await FS.Sync.enqueueBatch(FS.App.activeSomityId, ops);
            FS.UI.closeModal();
            FS.UI.toast(res.ok ? (FS.toBn(ops.length) + ' জনের কিস্তি একসাথে সেভ ও সিঙ্ক হয়েছে ✓') : (FS.toBn(ops.length) + 'টি কিস্তি অফলাইন কিউতে সংরক্ষিত হয়েছে'));
            await FS.App.refreshActive(false);
          };
        }
      );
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
          '<option value="onetime_capital" ' + (defType === 'onetime_capital' ? 'selected' : '') + '>এককালীন মূলধন জমা (কিস্তি নয়)</option>' +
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
            return '<option value="' + FS.esc(m.member_id) + '" ' + (m.member_id === preMemberId ? 'selected' : '') + '>' + FS.esc(m.name) + ' (#' + FS.esc(FS.padMemberNo(m.member_no)) + ' • ' + FS.esc(m.area || 'সাধারণ') + ')</option>';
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
        '<div id="tx-inc-sec-wrap" class="hidden"><label class="field-lbl">আয়ের খাত</label><select id="tx-inc-sec" class="neo-select">' + (FS.INCOME_SECTORS || []).map(function(s) { return '<option>' + FS.esc(s) + '</option>'; }).join('') + '</select></div>' +
        '<label class="field-lbl">নোট / রেফারেন্স (ঐচ্ছিক)</label>' +
        '<input id="tx-note" class="neo-input" placeholder="যেমন: বিকাশ TrxID বা রসিদ নং" />' +
        '<div id="tx-sim-preview" class="pay-sim-box"></div>' +
        '<button id="btn-tx-save" class="btn btn-coral" style="width:100%;margin-top:14px;">সেভ করুন ও রসিদ দেখুন</button>',
        function() {
          function updateTxSim() {
            var secWrap = document.getElementById('tx-inc-sec-wrap');
            if (secWrap) secWrap.classList.toggle('hidden', document.getElementById('tx-type').value !== 'office_income');
            var box = document.getElementById('tx-sim-preview');
            if (!box) return;
            var mid = document.getElementById('tx-mem').value;
            var tp = document.getElementById('tx-type').value;
            var amt = Number(document.getElementById('tx-amt').value || 0);
            var mem = activeMems.find(function(x) { return x.member_id === mid; });
            if (!mem) { box.textContent = 'সমিতির অফিস খাতের এন্ট্রি।'; return; }
            if (tp === 'onetime_capital') { box.textContent = 'এককালীন মূলধন ' + FS.taka(amt) + ' সরাসরি মূলধন ও শেয়ারে যুক্ত হবে।'; return; }
            if (FS.SmartPay && (tp === 'installment' || tp === 'deposit')) {
              box.textContent = FS.SmartPay.simulatePayment(state, mem, amt);
            } else {
              box.textContent = FS.esc(mem.name) + ' — ' + FS.taka(amt);
            }
          }
          ['tx-mem', 'tx-type', 'tx-amt'].forEach(function(id) {
            var el = document.getElementById(id);
            if (el) el.oninput = el.onchange = updateTxSim;
          });
          updateTxSim();
          document.getElementById('btn-tx-save').onclick = async function() {
            var amt = Number(document.getElementById('tx-amt').value || 0);
            if (amt <= 0) return FS.UI.toast('সঠিক টাকার অঙ্ক দিন');
            var type = document.getElementById('tx-type').value;
            var mid = document.getElementById('tx-mem').value;
            if (['installment', 'deposit', 'onetime_capital', 'withdraw'].indexOf(type) !== -1 && !mid) {
              return FS.UI.toast('সদস্যের জমা/উত্তোলনের জন্য সদস্য নির্বাচন করুন');
            }
            var session = FS.Auth.getSession();
            var perVal = FS.normalizePeriod(document.getElementById('tx-period').value.trim() || FS.curPeriod());
            var lockedYrs = (state.settings && Array.isArray(state.settings.locked_years)) ? state.settings.locked_years : [];
            if (lockedYrs.indexOf(perVal.slice(0, 4)) !== -1) {
              return FS.UI.toast('অর্থবছর ' + FS.toBn(perVal.slice(0, 4)) + ' লক করা আছে! নতুন এন্ট্রি করা যাবে না।');
            }
            var rawNote = document.getElementById('tx-note').value.trim();
            if (type === 'office_income' && document.getElementById('tx-inc-sec')) {
              rawNote = '[' + document.getElementById('tx-inc-sec').value + '] ' + rawNote;
            }
            var payload = {
              type: type,
              member_id: mid,
              amount: amt,
              account_type: document.getElementById('tx-acc').value,
              period: document.getElementById('tx-period').value.trim() || FS.curPeriod(),
              is_advance: document.getElementById('tx-adv').checked,
              note: rawNote,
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
        (isStaff ? '<div class="row-gap" style="gap:6px;"><button id="btn-bulk-tx" class="btn btn-sm btn-green">বাল্ক</button><button id="btn-new-tx" class="btn btn-sm btn-coral">' + FSIcons.svg('plus', 15) + ' এন্ট্রি</button></div>' : '') +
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
              '<div><strong>' + FS.esc(m.name) + '</strong> <span class="muted">#' + FS.esc(FS.padMemberNo(m.member_no)) + '</span>' +
              '<div class="muted">প্রদেয়: ' + FS.taka(item.required) + ' • বকেয়া: <strong style="color:var(--accent);">' + FS.taka(item.due) + '</strong></div></div>' +
              (isStaff ? '<button class="btn btn-sm btn-coral" data-mat-pay="' + FS.esc(m.member_id) + '" data-mat-amt="' + item.due + '">আদায়</button>' : '<span class="badge badge-coral">বকেয়া</span>') +
            '</div>';
          }).join('') +
          calc.paidMembers.map(function(item) {
            var m = item.member;
            return '<div class="matrix-row" style="opacity:0.85;">' +
              '<div><strong>' + FS.esc(m.name) + '</strong> <span class="muted">#' + FS.esc(FS.padMemberNo(m.member_no)) + '</span>' +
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
    if (document.getElementById('btn-bulk-tx')) {
      document.getElementById('btn-bulk-tx').onclick = function() { FS.Ledger.openBulkCollectModal(state, selectedPeriod); };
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
      b.onclick = function() {
        var txId = b.getAttribute('data-void');
        FS.UI.confirmModal('লেনদেন বাতিল (Undo) নিশ্চিত করুন',
          'আপনি কি নিশ্চিতভাবে রসিদ নং ' + txId + ' বাতিল (Void) করতে চান? এটি অডিট লগে স্থায়ীভাবে রেকর্ড থাকবে।',
          'হ্যাঁ, বাতিল করুন',
          async function() {
            await FS.Sync.enqueue(FS.App.activeSomityId, 'ledger_void', { tx_id: txId, reason: 'এডমিন কর্তৃক বাতিল (Audit Undo)' });
            FS.UI.toast('লেনদেন বাতিল (Void) ও অডিট লগে সংরক্ষিত হয়েছে');
            FS.App.refreshActive(false);
          }, true
        );
      };
    });
  }

  /* ==================== 2. TWO-WAY LOANS (GIVEN & TAKEN), GUARANTORS & EMI CHECKLIST ==================== */
  function renderLoans(slot, state, isStaff, isCashierPlus) {
    var calc = FS.LedgerCalc.compute(state);
    var memMap = {};
    (state.members || []).forEach(function(m) { memMap[m.member_id] = m; });
    var loans = (state.loans || []).slice().sort(function(a, b) { return Number(b.disbursed_at) - Number(a.disbursed_at); });

    slot.innerHTML =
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
            var lm = {}; try { lm = JSON.parse(ln.meta_json || '{}'); } catch (e) {}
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
          '<div><label class="field-lbl">অ্যাকাউন্ট মাধ্যম</label><select id="al-acc" class="neo-select"><option value="cash">নগদ</option><option value="bkash">বিকাশ</option><option value="nagad">নগদ অ্যাপ</option><option value="bank">ব্যাংক</option></select></div>' +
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
        '<label class="field-lbl">মাধ্যম</label><select id="ar-acc" class="neo-select"><option value="cash">নগদ</option><option value="bkash">বিকাশ</option><option value="nagad">নগদ অ্যাপ</option><option value="bank">ব্যাংক</option></select>' +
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
        '<button id="btn-open-rc2" class="btn btn-gold" style="width:100%;margin-top:8px;">১০-ধরনের রিপোর্ট কেন্দ্র ও ১২-মাস স্টেটমেন্ট</button>' +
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
    if (document.getElementById('btn-open-rc2')) document.getElementById('btn-open-rc2').onclick = function() { FS.Reports.openReportCenterModal(state); };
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

  /* ==================== 7. SEPARATE CAPITAL/DIVIDEND LEDGER, OPENING CASH & AUDIT LOG ==================== */
  function renderDividendAndAudit(slot, state, isAdmin) {
    var c = FS.LedgerCalc.compute(state);
    var totalShares = c.activeMembers.reduce(function(acc, m) {
      var st = FS.SmartPay ? FS.SmartPay.computeMemberStatus(state, m) : { effectiveShares: Math.max(1, Number(m.shares || 1)) };
      return acc + Math.max(0.0001, Number(st.effectiveShares || 1));
    }, 0) || 1;
    var totalPrincipalAll = c.activeMembers.reduce(function(acc, m) { return acc + Math.max(0, c.memberPrincipal[m.member_id] || 0); }, 0);
    var suggestedPerShare = Math.max(0, Math.floor(c.netProfit / totalShares));
    var profitPerLakh = totalPrincipalAll > 0 ? Math.round((c.netProfit / totalPrincipalAll) * 100000) : 0;
    var logs = (state.audit || []).slice().reverse().slice(0, 35);

    var divRowsHtml = c.activeMembers.map(function(m) {
      var prin = Math.round(c.memberPrincipal[m.member_id] || 0);
      var divEarned = Math.round(c.memberDividend[m.member_id] || 0);
      var mst = FS.SmartPay ? FS.SmartPay.computeMemberStatus(state, m) : { effectiveShares: m.shares || 1 };
      var estDiv = Math.max(0, Math.round(Number(mst.effectiveShares || 1) * suggestedPerShare));
      return '<tr>' +
        '<td><strong>' + FS.esc(m.name) + '</strong></td>' +
        '<td>' + FS.taka(prin) + '</td>' +
        '<td>' + FS.toBn(mst.effectiveShares) + '</td>' +
        '<td style="color:var(--accent-green);">' + FS.taka(divEarned) + '</td>' +
        '<td><strong>' + FS.taka(prin + divEarned) + '</strong><div class="muted">সম্ভাব্য: +' + FS.taka(estDiv) + '</div></td>' +
      '</tr>';
    }).join('');

    slot.innerHTML =
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">মূলধন বনাম লভ্যাংশ (আলাদা লেজার)</h3>' +
        '<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
          '<div class="row-between"><span>বণ্টনযোগ্য নিট মুনাফা</span><strong>' + FS.taka(c.netProfit) + '</strong></div>' +
          '<div class="row-between" style="margin-top:4px;"><span>মোট সক্রিয় শেয়ার</span><strong>' + FS.toBn(Number(totalShares.toFixed(2))) + ' টি</strong></div>' +
          '<div class="row-between" style="margin-top:4px;"><span>প্রতি শেয়ারে সম্ভাব্য লাভ</span><strong style="color:var(--accent-green);">' + FS.taka(suggestedPerShare) + '</strong></div>' +
          '<div class="row-between" style="margin-top:4px;"><span>প্রতি ১ লক্ষ টাকা জমায় লাভ</span><strong style="color:var(--accent-blue);">' + FS.taka(profitPerLakh) + '</strong></div>' +
        '</div>' +
        '<div class="tbl-wrap" style="margin-bottom:12px;"><table class="neo-table">' +
          '<thead><tr><th>সদস্য</th><th>মূল জমা</th><th>শেয়ার</th><th>লভ্যাংশ</th><th>মোট পাওনা</th></tr></thead>' +
          '<tbody>' + (divRowsHtml || '<tr><td colspan="5" class="muted-center">কোনো সক্রিয় সদস্য নেই</td></tr>') + '</tbody>' +
        '</table></div>' +
        (isAdmin
          ? '<div class="row-gap">' +
              '<input id="div-per-share" type="number" class="neo-input" style="flex:1;" value="' + suggestedPerShare + '" placeholder="প্রতি শেয়ারে ৳" />' +
              '<button id="btn-div-run" class="btn btn-gold">সব সদস্যকে বণ্টন করুন</button>' +
            '</div>'
          : '') +
      '</div>' +
      (isAdmin ?
        '<div class="neo-card">' +
          '<h3 style="margin:0 0 6px;">প্রারম্ভিক হাতে নগদ (Opening Cash)</h3>' +
          '<div class="muted" style="margin-bottom:8px;">সমিতি অ্যাপে শুরুর তারিখে হাতে থাকা প্রকৃত নগদ টাকা এখানে একবার সেট করুন।</div>' +
          '<div class="row-gap" style="flex-wrap:nowrap;">' +
            '<input id="op-cash-inp" type="number" class="neo-input" value="' + (c.openingCash || 0) + '" />' +
            '<button id="btn-op-cash-save" class="btn btn-blue" style="white-space:nowrap;">সেভ করুন</button>' +
          '</div>' +
        '</div>' : '') +
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:8px;"><h3 style="margin:0;">অডিট ও সুরক্ষা লগ (' + FS.toBn(logs.length) + ')</h3><div class="row-gap" style="gap:6px;"><button id="btn-aud-tools" class="btn btn-sm btn-blue">৫-পয়েন্ট চেক</button><button id="btn-aud-csv" class="btn btn-sm btn-gold">অডিট CSV</button></div></div>' +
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
      document.getElementById('btn-div-run').onclick = function() {
        var ps = Number(document.getElementById('div-per-share').value || 0);
        if (ps <= 0) return FS.UI.toast('প্রতি শেয়ারের লভ্যাংশ ০-এর বেশি দিন');
        FS.UI.confirmModal('লভ্যাংশ বণ্টন নিশ্চিত করুন',
          'প্রতি শেয়ারে ' + FS.taka(ps) + ' হারে সকল সক্রিয় সদস্যের অ্যাকাউন্টে লভ্যাংশ যুক্ত করা হবে। আপনি কি নিশ্চিত?',
          'হ্যাঁ, বণ্টন করুন',
          async function() {
            await FS.Sync.enqueue(FS.App.activeSomityId, 'dividend_distribute', { per_share_amount: ps, period: FS.curPeriod() });
            FS.UI.toast('লভ্যাংশ আলাদা লেজারে সকল সক্রিয় সদস্যের অ্যাকাউন্টে যোগ হয়েছে ✓');
            FS.App.refreshActive(false);
          }, false
        );
      };
    }
    if (document.getElementById('btn-aud-tools')) document.getElementById('btn-aud-tools').onclick = function() { FS.ProTools.openSecurityAuditToolsModal(state); };
    if (document.getElementById('btn-aud-csv')) document.getElementById('btn-aud-csv').onclick = function() { FS.Reports.exportAuditCsv(state); };
    if (document.getElementById('btn-op-cash-save')) {
      document.getElementById('btn-op-cash-save').onclick = async function() {
        var val = Math.max(0, Number(document.getElementById('op-cash-inp').value || 0));
        var r = await FS.Api.call('committee_save', { somity_id: FS.App.activeSomityId, committee: (state.settings || {}).committee || [], opening_cash: val });
        FS.UI.toast(r.ok ? 'প্রারম্ভিক হাতে নগদ সেভ হয়েছে ✓' : (r.error || 'ব্যর্থ'));
        if (r.ok) FS.App.refreshActive(true);
      };
    }
  }
  /* ==================== CLEAN 2-TAB MEMBER VIEWS (আমার পাসবই & আমার ঋণ) ==================== */
  function renderMemberOwnPassbook(slot, state) {
    var session = FS.Auth.getSession();
    var uid = session && session.user ? session.user.user_id : '';
    var myMem = (state.members || []).find(function(m) { return m.user_id === uid; });
    if (!myMem) {
      slot.innerHTML = '<div class="neo-card muted-center">আপনার সদস্য প্রোফাইল পাওয়া যায়নি।</div>';
      return;
    }
    var ms = FS.SmartPay ? FS.SmartPay.computeMemberStatus(state, myMem) : null;
    var myTxs = (state.ledger || []).filter(function(t) {
      return t.member_id === myMem.member_id && String(t.is_voided) !== 'yes';
    }).sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); });

    var totalIn = 0, totalOut = 0;
    myTxs.forEach(function(t) {
      var a = Number(t.amount || 0);
      if (['installment', 'deposit', 'onetime_capital', 'dividend'].indexOf(t.type) !== -1) totalIn += a;
      else if (t.type === 'withdraw') totalOut += a;
    });
    var netBal = totalIn - totalOut;

    slot.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:8px;">' +
          '<div><strong>' + FS.esc(myMem.name) + '</strong> <span class="muted">#' + FS.esc(FS.padMemberNo(myMem.member_no)) + '</span></div>' +
          '<span class="badge badge-green">স্থিতি: ' + FS.taka(netBal) + '</span>' +
        '</div>' +
        '<div class="grid-2" style="margin-bottom:10px;">' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">মোট জমা</div><strong style="color:var(--accent-green);">' + FS.taka(totalIn) + '</strong></div>' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">পরিশোধিত মাস</div><strong style="font-size:12.5px;">' + FS.esc(ms ? ms.paidThroughLabel : '-') + '</strong></div>' +
        '</div>' +
        '<div class="grid-2" style="gap:7px;">' +
          '<button id="mb-self-pay" class="btn btn-sm btn-coral">' + FSIcons.svg('plus', 14) + ' কিস্তি পাঠান</button>' +
          '<button id="mb-full-pb" class="btn btn-sm btn-blue">' + FSIcons.svg('book', 14) + ' PDF / WhatsApp</button>' +
        '</div>' +
      '</div>' +
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">আমার লেনদেন ইতিহাস (' + FS.toBn(myTxs.length) + ')</h3>' +
        (myTxs.length === 0
          ? '<div class="muted-center">এখনো আপনার কোনো লেনদেন যুক্ত হয়নি।</div>'
          : myTxs.map(function(tx) {
              var isOut = tx.type === 'withdraw' || tx.type === 'loan_disburse';
              return '<div class="matrix-row">' +
                '<div><strong>' + FS.esc(FS.TX_TYPE_LABELS[tx.type] || tx.type) + '</strong>' +
                '<div class="muted">' + FS.formatDateBn(tx.created_at) + ' • ' + FS.esc(FS.WALLET_LABELS[tx.account_type] || tx.account_type) + (tx.period ? ' • ' + FS.toBn(tx.period) : '') + '</div></div>' +
                '<div style="text-align:right;">' +
                  '<div style="font-weight:700;color:' + (isOut ? 'var(--accent)' : 'var(--accent-green)') + ';">' + (isOut ? '- ' : '+ ') + FS.taka(tx.amount) + '</div>' +
                  '<button class="btn btn-sm" style="padding:3px 8px;margin-top:3px;font-size:10.5px;" data-mpb-rcpt="' + FS.esc(tx.tx_id) + '">রসিদ</button>' +
                '</div>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    if (document.getElementById('mb-self-pay')) document.getElementById('mb-self-pay').onclick = function() { FS.SmartPay.openSelfPayModal(state); };
    if (document.getElementById('mb-full-pb') && FS.MembersPolicy) {
      document.getElementById('mb-full-pb').onclick = function() { FS.MembersPolicy.openDigitalPassbook(state, myMem.member_id); };
    }
    slot.querySelectorAll('[data-mpb-rcpt]').forEach(function(b) {
      b.onclick = function() {
        var tx = myTxs.find(function(x) { return x.tx_id === b.getAttribute('data-mpb-rcpt'); });
        if (tx && FS.Reports) FS.Reports.openReceiptModal(state, tx);
      };
    });
  }

  function renderMemberOwnLoans(slot, state) {
    var session = FS.Auth.getSession();
    var uid = session && session.user ? session.user.user_id : '';
    var myMem = (state.members || []).find(function(m) { return m.user_id === uid; });
    var myLoans = myMem ? (state.loans || []).filter(function(ln) { return ln.member_id === myMem.member_id; }) : [];

    if (!myLoans.length) {
      slot.innerHTML = '<div class="neo-card muted-center">আপনার নামে বর্তমানে কোনো ঋণ নেই ✓</div>';
      return;
    }
    slot.innerHTML = myLoans.map(function(ln) {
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
  }
})(window);
