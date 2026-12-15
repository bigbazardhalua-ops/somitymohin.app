(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var activeSub = 'tx';
  var txViewMode = 'history'; // 'history' | 'matrix'
  var walletFilter = 'all';
  var txSearchQuery = '';
  var txYearFilter = 'all';
  var txPageLimit = 80;
  var selectedPeriod = FS.curPeriod();

  FS.Ledger = {
    setSubTab: function(sub) { activeSub = sub || 'tx'; },
    getSelectedPeriod: function() { return selectedPeriod; },
    setSelectedPeriod: function(p) { selectedPeriod = p || FS.curPeriod(); },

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
        if (activeSub === 'my_loans') FS._LedgerLoans.renderMemberOwnLoans(mSlot, state);
        else FS._LedgerSchemes.renderMemberOwnPassbook(mSlot, state);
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
      if (mods.welfare_fund) tabs.push(['welfare', 'কল্যাণ তহবিল']);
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
      else if (activeSub === 'loans') FS._LedgerLoans.renderLoans(slot, state, isStaff, isCashierPlus);
      else if (activeSub === 'bankinvest' && FS.BankInvest) FS.BankInvest.render(slot, state);
      else if (activeSub === 'gov' && FS.Governance) FS.Governance.render(slot, state);
      else if (activeSub === 'calendar') FS._LedgerSchemes.renderCalendarAndReports(slot, state);
      else if (activeSub === 'tan') FS._LedgerSchemes.renderTanSomity(slot, state, isAdmin);
      else if (activeSub === 'dpsfdr') FS._LedgerSchemes.renderDpsFdr(slot, state, isStaff);
      else if (activeSub === 'welfare' && FS._TrustVault) FS._TrustVault.renderWelfareFund(slot, state, isStaff, isAdmin);
      else if (activeSub === 'officer') FS._LedgerSchemes.renderOfficerHandover(slot, state, isStaff);
      else FS._LedgerSchemes.renderDividendAndAudit(slot, state, isAdmin);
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
          '<div><label class="field-lbl">ওয়ালেট মাধ্যম</label><select id="bkc-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select></div>' +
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
            '<select id="tx-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select></div>' +
        '</div>' +
        (function() {
          var bks = (state.bank_accounts || []).filter(function(b) { return b.status !== 'closed'; });
          if (!bks.length) return '';
          return '<div id="tx-bank-wrap" class="hidden"><label class="field-lbl">নির্দিষ্ট ব্যাংক অ্যাকাউন্ট (অটো ব্যালেন্স আপডেট হবে)</label>' +
            '<select id="tx-bank-id" class="neo-select"><option value="">-- সাধারণ ব্যাংক ওয়ালেট --</option>' +
            bks.map(function(b) { return '<option value="' + FS.esc(b.bank_id) + '">' + FS.esc(b.bank_name) + (b.acct_last4 ? (' (..' + FS.esc(b.acct_last4) + ')') : '') + '</option>'; }).join('') +
            '</select></div>';
        })() +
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
            var bkWrap = document.getElementById('tx-bank-wrap');
            if (bkWrap) bkWrap.classList.toggle('hidden', document.getElementById('tx-acc').value !== 'bank');
            var box = document.getElementById('tx-sim-preview');
            if (!box) return;
            var mid = document.getElementById('tx-mem').value;
            var tp = document.getElementById('tx-type').value;
            var amt = Number(document.getElementById('tx-amt').value || 0);
            var mem = activeMems.find(function(x) { return x.member_id === mid; });
            var mcLimTx = Math.max(0, Number((state.settings && state.settings.maker_checker_limit) || 0));
            if (state.role !== 'owner' && mcLimTx > 0 && amt >= mcLimTx && ['office_expense', 'withdraw'].indexOf(tp) !== -1) {
              box.textContent = '⚠️ ' + FS.taka(mcLimTx) + '+ হওয়ায় সেভ করলে Owner/অন্য অ্যাডমিনের ২য় অনুমোদনের জন্য যাবে।';
              return;
            }
            if (!mem) { box.textContent = 'সমিতির অফিস খাতের এন্ট্রি।'; return; }
            if (tp === 'onetime_capital') { box.textContent = 'এককালীন মূলধন ' + FS.taka(amt) + ' সরাসরি মূলধন ও শেয়ারে যুক্ত হবে।'; return; }
            if (FS.SmartPay && (tp === 'installment' || tp === 'deposit')) {
              box.textContent = FS.SmartPay.simulatePayment(state, mem, amt);
            } else {
              box.textContent = FS.esc(mem.name) + ' — ' + FS.taka(amt);
            }
          }
          ['tx-mem', 'tx-type', 'tx-amt', 'tx-acc'].forEach(function(id) {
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
              bank_id: (document.getElementById('tx-acc').value === 'bank' && document.getElementById('tx-bank-id')) ? document.getElementById('tx-bank-id').value : '',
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
      var allSorted = (state.ledger || []).slice().sort(function(a, b) { return Number(b.created_at) - Number(a.created_at); });
      var availYears = [];
      allSorted.forEach(function(t) {
        var y = FS.normalizePeriod(t.period || '').slice(0, 4);
        if (y && y.length === 4 && availYears.indexOf(y) === -1) availYears.push(y);
      });
      availYears.sort().reverse();
      if (txYearFilter !== 'all' && availYears.indexOf(txYearFilter) === -1) txYearFilter = 'all';

      var qTx = txSearchQuery.trim().toLowerCase();
      var list = allSorted.filter(function(t) {
        if (walletFilter !== 'all' && t.account_type !== walletFilter) return false;
        if (txYearFilter !== 'all' && FS.normalizePeriod(t.period || '').slice(0, 4) !== txYearFilter) return false;
        if (!qTx) return true;
        var tm = memMap[t.member_id];
        var mName = tm ? String(tm.name || '').toLowerCase() : 'সমিতি অফিস';
        var mNo = tm ? String(tm.member_no || '') : '';
        var tLbl = String(FS.TX_TYPE_LABELS[t.type] || t.type || '').toLowerCase();
        return mName.indexOf(qTx) !== -1 || mNo.indexOf(qTx) !== -1 || tLbl.indexOf(qTx) !== -1 ||
               String(t.note || '').toLowerCase().indexOf(qTx) !== -1 || String(t.period || '').indexOf(qTx) !== -1;
      });
      var visibleTx = list.slice(0, txPageLimit);

      html +=
        '<div class="row-gap" style="margin-bottom:8px;flex-wrap:nowrap;">' +
          '<input id="tx-search" class="neo-input" value="' + FS.esc(txSearchQuery) + '" placeholder="সদস্য, নোট, খাত বা মাস খুঁজুন..." style="flex:1;" />' +
          (availYears.length > 0
            ? '<select id="tx-year-filter" class="neo-select" style="width:104px;padding:9px 8px;font-size:12px;">' +
                '<option value="all">সব বছর</option>' +
                availYears.map(function(y) { return '<option value="' + FS.esc(y) + '" ' + (txYearFilter === y ? 'selected' : '') + '>' + FS.toBn(y) + '</option>'; }).join('') +
              '</select>'
            : '') +
        '</div>' +
        '<div class="chip-bar">' +
          [['all', 'সব মাধ্যম'], ['cash', 'নগদ'], ['bkash', 'বিকাশ'], ['nagad', 'নগদ অ্যাপ'], ['bank', 'ব্যাংক']].map(function(w) {
            return '<button class="chip-btn ' + (walletFilter === w[0] ? 'active' : '') + '" data-wf="' + w[0] + '">' + w[1] + '</button>';
          }).join('') +
        '</div>' +
        (list.length === 0
          ? '<div class="glass-card muted-center">এই ফিল্টারে কোনো লেনদেন পাওয়া যায়নি।</div>'
          : visibleTx.map(function(tx) {
              var m = memMap[tx.member_id];
              var isVoid = String(tx.is_voided) === 'yes';
              var isOut = ['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'transfer_out', 'asset_invest', 'invest_loss', 'welfare_out', 'dividend_cash'].indexOf(tx.type) !== -1;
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
            }).join('') + (list.length > visibleTx.length
              ? '<button id="btn-tx-more" class="btn btn-sm btn-blue" style="width:100%;margin-top:6px;">আরও লেনদেন দেখুন (বাকি ' + FS.toBn(list.length - visibleTx.length) + 'টি)</button>'
              : '')
        );
    }

    slot.innerHTML = html;

    slot.querySelectorAll('[data-txm]').forEach(function(b) {
      b.onclick = function() { txViewMode = b.getAttribute('data-txm'); renderTransactionsAndMatrix(slot, state, isStaff, isAdmin); };
    });
    slot.querySelectorAll('[data-wf]').forEach(function(b) {
      b.onclick = function() { walletFilter = b.getAttribute('data-wf'); txPageLimit = 80; renderTransactionsAndMatrix(slot, state, isStaff, isAdmin); };
    });
    if (document.getElementById('tx-search')) {
      var txS = document.getElementById('tx-search');
      txS.oninput = function(e) {
        txSearchQuery = e.target.value;
        txPageLimit = 80;
        var pos = txS.selectionStart || txSearchQuery.length;
        renderTransactionsAndMatrix(slot, state, isStaff, isAdmin);
        var nextS = document.getElementById('tx-search');
        if (nextS) { nextS.focus(); try { nextS.setSelectionRange(pos, pos); } catch (er) {} }
      };
    }
    if (document.getElementById('tx-year-filter')) {
      document.getElementById('tx-year-filter').onchange = function(e) {
        txYearFilter = e.target.value || 'all';
        txPageLimit = 80;
        renderTransactionsAndMatrix(slot, state, isStaff, isAdmin);
      };
    }
    if (document.getElementById('btn-tx-more')) {
      document.getElementById('btn-tx-more').onclick = function() {
        txPageLimit += 80;
        renderTransactionsAndMatrix(slot, state, isStaff, isAdmin);
      };
    }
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
})(window);
