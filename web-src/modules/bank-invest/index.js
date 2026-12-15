(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var subView = 'invest'; // 'invest' | 'banks'

  function computeBankBalances(state) {
    var map = {};
    (state.bank_accounts || []).forEach(function(b) {
      map[b.bank_id] = Number(b.opening_balance || 0);
    });
    (state.bank_txns || []).forEach(function(t) {
      var amt = Number(t.amount || 0);
      var ty = String(t.tx_type || '');
      if (ty === 'cash_to_bank' || ty === 'fdr_credit' || ty === 'sale_credit' || ty === 'loan_credit' || ty === 'direct_deposit') {
        map[t.bank_id] = (map[t.bank_id] || 0) + amt;
      } else if (ty === 'bank_to_cash' || ty === 'fdr_debit' || ty === 'land_debit' || ty === 'loan_debit' || ty === 'direct_withdraw') {
        map[t.bank_id] = (map[t.bank_id] || 0) - amt;
      } else if (ty === 'bank_transfer') {
        map[t.bank_id] = (map[t.bank_id] || 0) - amt;
        if (t.to_bank_id) map[t.to_bank_id] = (map[t.to_bank_id] || 0) + amt;
      }
    });
    return map;
  }

  function computeAssetSummary(state) {
    var invTotal = 0, fdrTotal = 0, landPaidTotal = 0, landMarketTotal = 0, actualProfit = 0;
    (state.assets || []).forEach(function(a) {
      var active = String(a.status) === 'active';
      var paid = Number(a.paid_amount !== undefined && a.paid_amount !== '' ? a.paid_amount : (a.principal || 0));
      actualProfit += Number(a.actual_profit || 0);
      if (!active) return;
      if (a.kind === 'investment') invTotal += paid;
      else if (a.kind === 'bank_fdr') fdrTotal += paid;
      else if (a.kind === 'land') {
        landPaidTotal += paid;
        landMarketTotal += Number(a.market_value || a.principal || 0);
      }
    });
    return {
      invTotal: Math.round(invTotal),
      fdrTotal: Math.round(fdrTotal),
      landPaidTotal: Math.round(landPaidTotal),
      landMarketTotal: Math.round(landMarketTotal),
      totalInvested: Math.round(invTotal + fdrTotal + landPaidTotal),
      actualProfit: Math.round(actualProfit)
    };
  }

  FS.BankInvest = {
    setSubView: function(v) { subView = v || 'invest'; },
    computeBankBalances: computeBankBalances,
    computeAssetSummary: computeAssetSummary,

    render: function(slot, state) {
      var canManage = ['owner', 'admin', 'cashier'].indexOf(state.role) !== -1;
      var banks = state.bank_accounts || [];
      var bMap = computeBankBalances(state);
      var totalBankBal = banks.reduce(function(acc, b) { return acc + (bMap[b.bank_id] || 0); }, 0);
      var aSum = computeAssetSummary(state);

      slot.innerHTML =
        '<div class="row-gap" style="margin-bottom:10px;">' +
          '<button class="chip-btn ' + (subView === 'invest' ? 'active' : '') + '" data-biv="invest">বিনিয়োগ, জমি ও FDR</button>' +
          '<button class="chip-btn ' + (subView === 'banks' ? 'active' : '') + '" data-biv="banks">ব্যাংক অ্যাকাউন্ট (' + FS.toBn(banks.length) + ')</button>' +
        '</div>' +
        '<div id="bi-body"></div>';

      slot.querySelectorAll('[data-biv]').forEach(function(b) {
        b.onclick = function() {
          subView = b.getAttribute('data-biv');
          FS.BankInvest.render(slot, state);
        };
      });

      var body = document.getElementById('bi-body');
      if (subView === 'banks') renderBanksView(body, state, banks, bMap, totalBankBal, canManage);
      else renderInvestLandView(body, state, banks, bMap, aSum, canManage);
    }
  };

  /* ==================== MULTI-BANK ACCOUNTS, TRANSFERS & BANK-LINKED FDR ==================== */
  function renderBanksView(body, state, banks, bMap, totalBankBal, canManage) {
    var bNameMap = {};
    banks.forEach(function(b) { bNameMap[b.bank_id] = b.bank_name; });
    var txns = (state.bank_txns || []).slice().reverse().slice(0, 25);

    body.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:10px;">' +
          '<div><div class="muted">মোট ব্যাংক ব্যালেন্স (' + FS.toBn(banks.length) + ' অ্যাকাউন্ট)</div>' +
          '<strong style="font-size:19px;color:var(--accent-blue);">' + FS.taka(totalBankBal) + '</strong></div>' +
          (canManage ? '<div class="row-gap" style="gap:6px;"><button id="btn-add-bank" class="btn btn-sm btn-coral">+ ব্যাংক</button><button id="btn-add-btx" class="btn btn-sm btn-gold">লেনদেন</button></div>' : '') +
        '</div>' +
        (banks.length === 0
          ? '<div class="neo-inset muted-center">কোনো ব্যাংক অ্যাকাউন্ট যোগ করা হয়নি। উপরে "+ ব্যাংক" চাপুন।</div>'
          : banks.map(function(b) {
              var bal = bMap[b.bank_id] || 0;
              return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
                '<div><strong>' + FS.esc(b.bank_name) + '</strong>' + (b.branch ? ' <span class="muted">(' + FS.esc(b.branch) + ')</span>' : '') +
                '<div class="muted">A/C: ' + FS.esc(b.acct_last4 || '-') + ' • প্রারম্ভিক: ' + FS.taka(b.opening_balance) + '</div></div>' +
                '<strong style="font-size:15px;color:var(--accent-green);">' + FS.taka(bal) + '</strong>' +
              '</div>';
            }).join('')
        ) +
      '</div>' +
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:8px;">' +
          '<strong>ব্যাংক লেনদেনের ইতিহাস</strong>' +
          (canManage && banks.length ? '<button id="btn-new-bfdr" class="btn btn-sm btn-blue">+ ব্যাংক FDR</button>' : '') +
        '</div>' +
        (txns.length === 0
          ? '<div class="muted-center">এখনো কোনো ব্যাংক লেনদেন রেকর্ড হয়নি।</div>'
          : txns.map(function(t) {
              var lbl = t.tx_type === 'cash_to_bank' ? 'নগদ → ব্যাংক'
                : (t.tx_type === 'bank_to_cash' ? 'ব্যাংক → নগদ'
                : (t.tx_type === 'bank_transfer' ? 'ব্যাংক → ' + (bNameMap[t.to_bank_id] || 'অন্য ব্যাংক')
                : (t.tx_type === 'fdr_debit' ? 'FDR/বিনিয়োগ কর্তন'
                : (t.tx_type === 'land_debit' ? 'জমি পেমেন্ট'
                : (t.tx_type === 'sale_credit' ? 'সম্পদ বিক্রয়/FDR জমা' : (t.tx_type === 'direct_deposit' ? 'সরাসরি জমা' : (t.tx_type === 'direct_withdraw' ? 'সরাসরি উত্তোলন/ব্যয়' : t.tx_type)))))));
              return '<div class="neo-inset row-between" style="margin-bottom:6px;font-size:12px;">' +
                '<div><strong>' + FS.esc(bNameMap[t.bank_id] || t.bank_id) + '</strong> • ' + FS.esc(lbl) +
                '<div class="muted">' + FS.esc(t.tx_date || '') + (t.note ? ' • ' + FS.esc(t.note) : '') + '</div></div>' +
                '<strong>' + FS.taka(t.amount) + '</strong>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    if (document.getElementById('btn-add-bank')) {
      document.getElementById('btn-add-bank').onclick = function() { openAddBankModal(); };
    }
    if (document.getElementById('btn-add-btx')) {
      document.getElementById('btn-add-btx').onclick = function() { openBankTxnModal(banks, bMap); };
    }
    if (document.getElementById('btn-new-bfdr')) {
      document.getElementById('btn-new-bfdr').onclick = function() { openAddAssetModal(state, banks, 'bank_fdr'); };
    }
  }

  function openAddBankModal() {
    FS.UI.openModal('নতুন ব্যাংক অ্যাকাউন্ট যোগ করুন',
      '<label class="field-lbl">ব্যাংকের নাম *</label><input id="ba-name" class="neo-input" placeholder="যেমন: সোনালী ব্যাংক / ইসলামী ব্যাংক" />' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">শাখা</label><input id="ba-branch" class="neo-input" placeholder="শাখার নাম" /></div>' +
        '<div><label class="field-lbl">শেষ ৪ ডিজিট / পরিচিতি</label><input id="ba-last4" class="neo-input" placeholder="যেমন: 4821" /></div>' +
      '</div>' +
      '<label class="field-lbl">প্রারম্ভিক ব্যালেন্স (৳)</label><input id="ba-open" type="number" class="neo-input" value="0" />' +
      '<button id="btn-ba-save" class="btn btn-coral" style="width:100%;margin-top:14px;">ব্যাংক সেভ করুন</button>',
      function() {
        document.getElementById('btn-ba-save').onclick = async function() {
          var r = await FS.Api.call('bank_account_save', {
            somity_id: FS.App.activeSomityId,
            bank_name: document.getElementById('ba-name').value.trim(),
            branch: document.getElementById('ba-branch').value.trim(),
            acct_last4: document.getElementById('ba-last4').value.trim(),
            opening_balance: Math.max(0, Number(document.getElementById('ba-open').value || 0))
          });
          FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
          if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
        };
      }
    );
  }

  function openBankTxnModal(banks, bMap) {
    if (!banks.length) return FS.UI.toast('আগে কমপক্ষে ১টি ব্যাংক অ্যাকাউন্ট যোগ করুন');
    var opts = banks.map(function(b) {
      return '<option value="' + FS.esc(b.bank_id) + '">' + FS.esc(b.bank_name) + ' (' + FS.taka(bMap[b.bank_id] || 0) + ')</option>';
    }).join('');

    FS.UI.openModal('ব্যাংক লেনদেন / ট্রান্সফার',
      '<label class="field-lbl">লেনদেনের ধরন</label>' +
      '<select id="bt-type" class="neo-select">' +
        '<option value="cash_to_bank">হাতে নগদ → ব্যাংকে জমা</option>' +
        '<option value="bank_to_cash">ব্যাংক → হাতে নগদ উত্তোলন</option>' +
        '<option value="bank_transfer">এক ব্যাংক → অন্য ব্যাংকে ট্রান্সফার</option>' +
      '</select>' +
      '<label class="field-lbl">ব্যাংক অ্যাকাউন্ট</label><select id="bt-bank" class="neo-select">' + opts + '</select>' +
      '<div id="bt-to-wrap" class="hidden"><label class="field-lbl">গন্তব্য ব্যাংক অ্যাকাউন্ট</label><select id="bt-to" class="neo-select">' + opts + '</select></div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">পরিমাণ (৳)</label><input id="bt-amt" type="number" class="neo-input" value="5000" /></div>' +
        '<div><label class="field-lbl">তারিখ</label><input id="bt-date" type="date" class="neo-input" value="' + new Date().toISOString().slice(0, 10) + '" /></div>' +
      '</div>' +
      '<label class="field-lbl">বিবরণ / চেক নং</label><input id="bt-note" class="neo-input" placeholder="ঐচ্ছিক বিবরণ" />' +
      '<button id="btn-bt-save" class="btn btn-coral" style="width:100%;margin-top:14px;">লেনদেন সংরক্ষণ করুন</button>',
      function() {
        document.getElementById('bt-type').onchange = function(e) {
          document.getElementById('bt-to-wrap').classList.toggle('hidden', e.target.value !== 'bank_transfer');
        };
        document.getElementById('btn-bt-save').onclick = async function() {
          var r = await FS.Api.call('bank_txn_add', {
            somity_id: FS.App.activeSomityId,
            tx_type: document.getElementById('bt-type').value,
            bank_id: document.getElementById('bt-bank').value,
            to_bank_id: document.getElementById('bt-to').value,
            amount: Number(document.getElementById('bt-amt').value || 0),
            tx_date: document.getElementById('bt-date').value,
            note: document.getElementById('bt-note').value.trim()
          });
          FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
          if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
        };
      }
    );
  }

  /* ==================== INVESTMENTS, LAND PARCELS (SPLIT FUNDING) & ASSET SALE ==================== */
  function renderInvestLandView(body, state, banks, bMap, aSum, canManage) {
    var assets = (state.assets || []).slice().reverse();
    var bNameMap = {};
    banks.forEach(function(b) { bNameMap[b.bank_id] = b.bank_name; });

    body.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:8px;">' +
          '<div><div class="muted">মোট সক্রিয় বিনিয়োগ (সাধারণ + FDR + জমি)</div>' +
          '<strong style="font-size:19px;color:var(--accent-blue);">' + FS.taka(aSum.totalInvested) + '</strong></div>' +
          '<span class="badge badge-green">অর্জিত লাভ: ' + FS.taka(aSum.actualProfit) + '</span>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">সাধারণ বিনিয়োগ</div><strong>' + FS.taka(aSum.invTotal) + '</strong></div>' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">সক্রিয় ব্যাংক FDR</div><strong>' + FS.taka(aSum.fdrTotal) + '</strong></div>' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">জমিতে পরিশোধিত (মূলধনী ব্যয়)</div><strong>' + FS.taka(aSum.landPaidTotal) + '</strong></div>' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">জমির আনুমানিক বাজারমূল্য</div><strong>' + FS.taka(aSum.landMarketTotal) + '</strong></div>' +
        '</div>' +
        (canManage ?
          '<div class="row-gap" style="margin-top:12px;">' +
            '<button id="btn-add-inv" class="btn btn-sm btn-coral">+ বিনিয়োগ</button>' +
            '<button id="btn-add-land" class="btn btn-sm btn-gold">+ জমি এন্ট্রি</button>' +
            '<button id="btn-add-bfdr2" class="btn btn-sm btn-blue">+ ব্যাংক FDR</button>' +
          '</div>' : '') +
      '</div>' +
      (assets.length === 0
        ? '<div class="glass-card muted-center">এখনো কোনো বিনিয়োগ, জমি বা ব্যাংক FDR এন্ট্রি হয়নি।</div>'
        : assets.map(function(a) {
            var meta = {}; try { meta = JSON.parse(a.meta_json || '{}'); } catch (e) {}
            var isLand = a.kind === 'land';
            var isFdr = a.kind === 'bank_fdr';
            var isSold = a.status === 'sold';
            var paid = Number(a.paid_amount !== undefined && a.paid_amount !== '' ? a.paid_amount : (a.principal || 0));
            var totalLandCost = isLand ? (Number(a.principal || 0) + Number(meta.reg_cost || 0) + Number(meta.other_cost || 0)) : Number(a.principal || 0);
            var landDue = isLand ? Math.max(0, totalLandCost - paid) : 0;
            var estGain = isLand ? (Number(a.market_value || 0) - totalLandCost) : 0;

            return '<div class="neo-card asset-card ' + (isSold ? 'sold' : (isLand ? 'land' : (isFdr ? 'fdr' : ''))) + '">' +
              '<div class="row-between">' +
                '<div><strong>' + FS.esc(a.title) + '</strong> <span class="badge">' + FS.esc(a.sector || a.kind) + '</span></div>' +
                '<span class="badge ' + (isSold ? '' : 'badge-green') + '">' + (isSold ? 'বিক্রিত/ভাঙানো' : 'সক্রিয়') + '</span>' +
              '</div>' +
              (isLand
                ? '<div class="muted" style="margin-top:4px;">' +
                    (meta.mouza ? 'মৌজা: ' + FS.esc(meta.mouza) + ' • ' : '') +
                    (meta.khatian ? 'খতিয়ান: ' + FS.esc(meta.khatian) + ' • ' : '') +
                    (meta.dag ? 'দাগ: ' + FS.esc(meta.dag) + ' • ' : '') +
                    (meta.size ? 'পরিমাণ: ' + FS.esc(meta.size) : '') +
                  '</div>' +
                  '<div class="muted" style="margin-top:4px;">মোট খরচ: <strong>' + FS.taka(totalLandCost) + '</strong> • পরিশোধ: <strong style="color:var(--accent-green);">' + FS.taka(paid) + '</strong> • বাকি: <strong style="color:var(--accent);">' + FS.taka(landDue) + '</strong></div>' +
                  '<div class="muted">বাজারমূল্য: ' + FS.taka(a.market_value || 0) + ' (আনুমানিক বৃদ্ধি: ' + FS.taka(estGain) + ' — বিক্রি না হওয়া পর্যন্ত লাভ নয়)</div>'
                : '<div class="muted" style="margin-top:4px;">মূলধন: <strong>' + FS.taka(paid) + '</strong> • আনুমানিক হার: ' + FS.toBn(a.expected_rate || 0) + '% • প্রকৃত লাভ/ক্ষতি: <strong>' + FS.taka(a.actual_profit || 0) + '</strong></div>' +
                  (isFdr ? '<div class="muted">ব্যাংক: ' + FS.esc(bNameMap[a.bank_id] || 'ব্যাংক') + (a.maturity_date ? ' • মেয়াদপূর্তি: ' + FS.esc(a.maturity_date) : '') + '</div>' : '')
              ) +
              (canManage && !isSold
                ? '<div class="row-gap" style="margin-top:10px;justify-content:flex-end;">' +
                    (isLand ? '<button class="btn btn-sm btn-gold" data-land-pay="' + FS.esc(a.asset_id) + '">+ বায়না / কিস্তি পেমেন্ট</button>' : '') +
                    (paid > 0 ? '<button class="btn btn-sm btn-blue" data-asset-sell="' + FS.esc(a.asset_id) + '">' + (isFdr ? 'FDR ভাঙান' : 'বিক্রয় / উত্তোলন') + '</button>' : '') +
                  '</div>'
                : '') +
            '</div>';
          }).join('')
      );

    if (document.getElementById('btn-add-inv')) document.getElementById('btn-add-inv').onclick = function() { openAddAssetModal(state, banks, 'investment'); };
    if (document.getElementById('btn-add-land')) document.getElementById('btn-add-land').onclick = function() { openAddAssetModal(state, banks, 'land'); };
    if (document.getElementById('btn-add-bfdr2')) document.getElementById('btn-add-bfdr2').onclick = function() { openAddAssetModal(state, banks, 'bank_fdr'); };

    body.querySelectorAll('[data-land-pay]').forEach(function(b) {
      b.onclick = function() { openLandPaymentModal(state, banks, b.getAttribute('data-land-pay')); };
    });
    body.querySelectorAll('[data-asset-sell]').forEach(function(b) {
      b.onclick = function() { openAssetSellModal(state, banks, b.getAttribute('data-asset-sell')); };
    });
  }

  function openAddAssetModal(state, banks, kind) {
    var bankOpts = '<option value="">-- ব্যাংক নির্বাচন --</option>' + banks.map(function(b) {
      return '<option value="' + FS.esc(b.bank_id) + '">' + FS.esc(b.bank_name) + '</option>';
    }).join('');
    var today = new Date().toISOString().slice(0, 10);

    if (kind === 'land') {
      FS.UI.openModal('নতুন জমি এন্ট্রি (আলাদা হিসাব)',
        '<div class="neo-inset muted" style="margin-bottom:8px;">জমি যোগ করলে একবারে নগদ টাকা কাটবে না — নিচে ধাপে ধাপে বায়না/কিস্তি/রেজিস্ট্রেশন পেমেন্ট এন্ট্রি করতে পারবেন।</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">জমির নাম / পরিচিতি *</label><input id="al-title" class="neo-input" placeholder="যেমন: জমি-০০১ (পশ্চিম পাড়া)" /></div>' +
          '<div><label class="field-lbl">ক্রয়ের তারিখ</label><input id="al-date" type="date" class="neo-input" value="' + today + '" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">মৌজা</label><input id="al-mouza" class="neo-input" /></div>' +
          '<div><label class="field-lbl">পরিমাণ (শতক)</label><input id="al-size" class="neo-input" placeholder="যেমন: ১০ শতক" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">খতিয়ান নম্বর</label><input id="al-khat" class="neo-input" /></div>' +
          '<div><label class="field-lbl">দাগ নম্বর</label><input id="al-dag" class="neo-input" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">ক্রয়মূল্য (৳) *</label><input id="al-price" type="number" class="neo-input" value="500000" /></div>' +
          '<div><label class="field-lbl">রেজিস্ট্রেশন খরচ (৳)</label><input id="al-reg" type="number" class="neo-input" value="0" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">অন্যান্য ক্রয় খরচ (৳)</label><input id="al-oth" type="number" class="neo-input" value="0" /></div>' +
          '<div><label class="field-lbl">বর্তমান বাজারমূল্য (৳)</label><input id="al-mkt" type="number" class="neo-input" value="500000" /></div>' +
        '</div>' +
        '<label class="field-lbl">দলিল নং / নোট</label><input id="al-note" class="neo-input" />' +
        '<button id="btn-al-save" class="btn btn-coral" style="width:100%;margin-top:14px;">জমি সংরক্ষণ করুন</button>',
        function() {
          document.getElementById('btn-al-save').onclick = async function() {
            var r = await FS.Api.call('asset_save', {
              somity_id: FS.App.activeSomityId, kind: 'land', sector: 'জমি',
              title: document.getElementById('al-title').value.trim(),
              purchase_date: document.getElementById('al-date').value,
              principal: Number(document.getElementById('al-price').value || 0),
              market_value: Number(document.getElementById('al-mkt').value || 0),
              meta: {
                mouza: document.getElementById('al-mouza').value.trim(),
                size: document.getElementById('al-size').value.trim(),
                khatian: document.getElementById('al-khat').value.trim(),
                dag: document.getElementById('al-dag').value.trim(),
                reg_cost: Number(document.getElementById('al-reg').value || 0),
                other_cost: Number(document.getElementById('al-oth').value || 0),
                note: document.getElementById('al-note').value.trim()
              }
            });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
      );
      return;
    }

    if (kind === 'bank_fdr') {
      FS.UI.openModal('ব্যাংক-লিংকড FDR (ডাবল-কাউন্ট মুক্ত)',
        '<div class="neo-inset muted" style="margin-bottom:8px;">নির্বাচিত ব্যাংক থেকে মূল টাকা কেটে FDR সম্পদে যুক্ত হবে, ফলে ব্যাংক ও FDR-এ দুবার গণনা হবে না।</div>' +
        '<label class="field-lbl">ব্যাংক অ্যাকাউন্ট</label><select id="af-bank" class="neo-select">' + bankOpts + '</select>' +
        '<label class="field-lbl">FDR নম্বর / বিবরণ *</label><input id="af-title" class="neo-input" placeholder="যেমন: FDR-2026-01" />' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">FDR মূল টাকা (৳) *</label><input id="af-amt" type="number" class="neo-input" value="100000" /></div>' +
          '<div><label class="field-lbl">বার্ষিক সুদের হার (%)</label><input id="af-rate" type="number" class="neo-input" value="9" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">খোলার তারিখ</label><input id="af-open" type="date" class="neo-input" value="' + today + '" /></div>' +
          '<div><label class="field-lbl">মেয়াদপূর্তি তারিখ</label><input id="af-mat" type="date" class="neo-input" /></div>' +
        '</div>' +
        '<button id="btn-af-save" class="btn btn-blue" style="width:100%;margin-top:14px;">ব্যাংক FDR সংরক্ষণ করুন</button>',
        function() {
          document.getElementById('btn-af-save').onclick = async function() {
            var r = await FS.Api.call('asset_save', {
              somity_id: FS.App.activeSomityId, kind: 'bank_fdr', sector: 'ব্যাংক FDR',
              bank_id: document.getElementById('af-bank').value,
              title: document.getElementById('af-title').value.trim(),
              principal: Number(document.getElementById('af-amt').value || 0),
              expected_rate: Number(document.getElementById('af-rate').value || 0),
              purchase_date: document.getElementById('af-open').value,
              maturity_date: document.getElementById('af-mat').value
            });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
      );
      return;
    }

    FS.UI.openModal('সাধারণ বিনিয়োগ এন্ট্রি',
      '<label class="field-lbl">বিনিয়োগের খাত</label>' +
      '<select id="ai-sec" class="neo-select"><option>ব্যবসায়িক প্রকল্প</option><option>স্থায়ী আমানত</option><option>সঞ্চয়ী বিনিয়োগ</option><option>অন্যান্য</option></select>' +
      '<label class="field-lbl">বিনিয়োগের বিবরণ *</label><input id="ai-title" class="neo-input" placeholder="যেমন: মৌসুমি ধান ব্যবসা প্রজেক্ট" />' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">মূলধন (৳) *</label><input id="ai-amt" type="number" class="neo-input" value="50000" /></div>' +
        '<div><label class="field-lbl">টাকার উৎস</label><select id="ai-src" class="neo-select"><option value="cash">হাতে নগদ</option><option value="bank">ব্যাংক</option><option value="bkash">বিকাশ</option><option value="nagad">নগদ অ্যাপ</option></select></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">আনুমানিক হার (%)</label><input id="ai-rate" type="number" class="neo-input" value="12" /></div>' +
        '<div><label class="field-lbl">প্রকৃত প্রাপ্ত লাভ/ক্ষতি (৳)</label><input id="ai-prof" type="number" class="neo-input" value="0" /></div>' +
      '</div>' +
      '<div class="muted" style="margin-top:6px;">আনুমানিক হার বণ্টনে যোগ হয় না — কেবল প্রকৃত প্রাপ্ত লাভ/ক্ষতিই নিট মুনাফায় যুক্ত হয়।</div>' +
      '<button id="btn-ai-save" class="btn btn-coral" style="width:100%;margin-top:14px;">বিনিয়োগ সংরক্ষণ করুন</button>',
      function() {
        document.getElementById('btn-ai-save').onclick = async function() {
          var r = await FS.Api.call('asset_save', {
            somity_id: FS.App.activeSomityId, kind: 'investment',
            sector: document.getElementById('ai-sec').value,
            title: document.getElementById('ai-title').value.trim(),
            principal: Number(document.getElementById('ai-amt').value || 0),
            source_account: document.getElementById('ai-src').value,
            expected_rate: Number(document.getElementById('ai-rate').value || 0),
            actual_profit: Number(document.getElementById('ai-prof').value || 0),
            purchase_date: today
          });
          FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
          if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
        };
      }
    );
  }

  function openLandPaymentModal(state, banks, assetId) {
    var land = (state.assets || []).find(function(x) { return x.asset_id === assetId; });
    if (!land) return;
    var bankOpts = '<option value="">-- ব্যাংক (প্রযোজ্য হলে) --</option>' + banks.map(function(b) {
      return '<option value="' + FS.esc(b.bank_id) + '">' + FS.esc(b.bank_name) + '</option>';
    }).join('');

    FS.UI.openModal('জমির বায়না / কিস্তি পেমেন্ট — ' + land.title,
      '<div class="neo-inset muted" style="margin-bottom:8px;">সমিতির নিজস্ব টাকা মূলধনী ব্যয় হিসেবে নগদ/ব্যাংক থেকে কাটবে (লাভ থেকে নয়), আর ধারের অংশ স্বয়ংক্রিয়ভাবে সমিতির দেনায় যুক্ত হবে।</div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">পেমেন্টের ধরন</label><select id="lp-type" class="neo-select"><option>বায়না</option><option>জমির মূল্য</option><option>রেজিস্ট্রেশন খরচ</option><option>অন্যান্য খরচ</option></select></div>' +
        '<div><label class="field-lbl">তারিখ</label><input id="lp-date" type="date" class="neo-input" value="' + new Date().toISOString().slice(0, 10) + '" /></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">সমিতির নিজস্ব টাকা (৳)</label><input id="lp-own" type="number" class="neo-input" value="100000" /></div>' +
        '<div><label class="field-lbl">ধার / ঋণের টাকা (৳)</label><input id="lp-bor" type="number" class="neo-input" value="0" /></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">নিজস্ব টাকার উৎস</label><select id="lp-src" class="neo-select"><option value="cash">হাতে নগদ</option><option value="bank">ব্যাংক</option><option value="bkash">বিকাশ</option></select></div>' +
        '<div><label class="field-lbl">ব্যাংক (যদি ব্যাংক হয়)</label><select id="lp-bnk" class="neo-select">' + bankOpts + '</select></div>' +
      '</div>' +
      '<label class="field-lbl">কার কাছ থেকে ধার (ধার > ০ হলে)</label><input id="lp-cred" class="neo-input" placeholder="ঋণদাতার নাম" />' +
      '<label class="field-lbl">নোট / রসিদ নং</label><input id="lp-note" class="neo-input" />' +
      '<button id="btn-lp-save" class="btn btn-coral" style="width:100%;margin-top:14px;">পেমেন্ট সংরক্ষণ করুন</button>',
      function() {
        document.getElementById('btn-lp-save').onclick = async function() {
          var r = await FS.Api.call('land_payment_add', {
            somity_id: FS.App.activeSomityId, asset_id: assetId,
            pay_type: document.getElementById('lp-type').value,
            pay_date: document.getElementById('lp-date').value,
            own_amount: Number(document.getElementById('lp-own').value || 0),
            borrow_amount: Number(document.getElementById('lp-bor').value || 0),
            source_account: document.getElementById('lp-src').value,
            bank_id: document.getElementById('lp-bnk').value,
            creditor: document.getElementById('lp-cred').value.trim(),
            note: document.getElementById('lp-note').value.trim()
          });
          FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
          if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
        };
      }
    );
  }

  function openAssetSellModal(state, banks, assetId) {
    var a = (state.assets || []).find(function(x) { return x.asset_id === assetId; });
    if (!a) return;
    var curPaid = Number(a.paid_amount !== undefined && a.paid_amount !== '' ? a.paid_amount : (a.principal || 0));
    var bankOpts = '<option value="">-- ব্যাংক (প্রযোজ্য হলে) --</option>' + banks.map(function(b) {
      return '<option value="' + FS.esc(b.bank_id) + '" ' + (b.bank_id === a.bank_id ? 'selected' : '') + '>' + FS.esc(b.bank_name) + '</option>';
    }).join('');

    FS.UI.openModal((a.kind === 'bank_fdr' ? 'FDR ভাঙানো' : 'সম্পদ বিক্রয়') + ' — ' + a.title,
      '<div class="neo-inset muted" style="margin-bottom:8px;">(প্রাপ্ত টাকা − মূলধন) পার্থক্য স্বয়ংক্রিয়ভাবে লাভ (আয়) বা ক্ষতি (খরচ) হিসেবে হিসাব হবে।</div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">বিক্রিত/ফেরত মূলধন (৳)</label><input id="as-prin" type="number" class="neo-input" value="' + curPaid + '" /></div>' +
        '<div><label class="field-lbl">প্রকৃত প্রাপ্ত টাকা (৳)</label><input id="as-proc" type="number" class="neo-input" value="' + curPaid + '" /></div>' +
      '</div>' +
      '<div id="as-pl-prev" class="pay-sim-box"></div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">টাকা কোথায় জমা হবে</label><select id="as-dest" class="neo-select"><option value="cash">হাতে নগদ</option><option value="bank" ' + (a.kind === 'bank_fdr' ? 'selected' : '') + '>ব্যাংক</option><option value="bkash">বিকাশ</option></select></div>' +
        '<div><label class="field-lbl">ব্যাংক অ্যাকাউন্ট</label><select id="as-bnk" class="neo-select">' + bankOpts + '</select></div>' +
      '</div>' +
      '<label class="field-lbl">নোট</label><input id="as-note" class="neo-input" />' +
      '<button id="btn-as-save" class="btn btn-coral" style="width:100%;margin-top:14px;">বিক্রয় / ভাঙানো নিশ্চিত করুন</button>',
      function() {
        function updPl() {
          var pl = Number(document.getElementById('as-proc').value || 0) - Number(document.getElementById('as-prin').value || 0);
          document.getElementById('as-pl-prev').innerHTML = pl >= 0
            ? 'নিট লাভ (আয় হিসেবে যোগ হবে): <strong style="color:#059669;">+' + FS.taka(pl) + '</strong>'
            : 'নিট ক্ষতি (খরচ হিসেবে বাদ যাবে): <strong style="color:var(--accent);">' + FS.taka(pl) + '</strong>';
        }
        document.getElementById('as-prin').oninput = updPl;
        document.getElementById('as-proc').oninput = updPl;
        updPl();

        document.getElementById('btn-as-save').onclick = async function() {
          var r = await FS.Api.call('asset_sell', {
            somity_id: FS.App.activeSomityId, asset_id: assetId,
            sold_principal: Number(document.getElementById('as-prin').value || 0),
            proceeds: Number(document.getElementById('as-proc').value || 0),
            dest_account: document.getElementById('as-dest').value,
            bank_id: document.getElementById('as-bnk').value,
            sale_date: new Date().toISOString().slice(0, 10),
            note: document.getElementById('as-note').value.trim()
          });
          FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
          if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
        };
      }
    );
  }
})(window);
