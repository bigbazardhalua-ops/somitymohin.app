(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var selectedCalDay = null;

  /* ==================== 3. CALENDAR REPORT & EXCEL / PDF EXPORTS ==================== */
  function renderCalendarAndReports(slot, state) {
    var parts = (FS.Ledger.getSelectedPeriod() || FS.curPeriod()).split('-');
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
        var isOut = ['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'transfer_out', 'asset_invest', 'invest_loss', 'welfare_out', 'dividend_cash'].indexOf(t.type) !== -1;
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
          '<input id="cal-month" type="month" class="neo-input" value="' + FS.esc(FS.Ledger.getSelectedPeriod()) + '" style="width:148px;padding:7px 10px;font-size:12.5px;" />' +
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
      FS.Ledger.setSelectedPeriod(e.target.value || FS.curPeriod());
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
        '<td><strong>' + FS.taka(prin + divEarned) + '</strong><div class="muted">সম্ভাব্য: +' + FS.taka(estDiv) + '</div>' +
          (isAdmin
            ? '<select class="neo-select" style="padding:3px 5px;font-size:11px;margin-top:4px;" data-div-mode="' + FS.esc(m.member_id) + '">' +
                '<option value="reinvest">মূলধনে যোগ</option>' +
                '<option value="cash">নগদ উত্তোলন</option>' +
              '</select>'
            : '') +
        '</td>' +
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
          ? '<div class="grid-2" style="margin-bottom:8px;">' +
              '<div><label class="field-lbl">সবার ডিফল্ট বণ্টন মোড</label><select id="div-global-mode" class="neo-select"><option value="reinvest">মূলধনে যোগ (Reinvest → শেয়ার বৃদ্ধি)</option><option value="cash">নগদ উত্তোলন (ক্যাশ/ব্যাংক থেকে পরিশোধ)</option></select></div>' +
              '<div><label class="field-lbl">নগদ পরিশোধের ওয়ালেট</label><select id="div-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select></div>' +
            '</div>' +
            '<div class="row-gap">' +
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
      (function() {
        var checks = (FS.ProTools && typeof FS.ProTools.runValidationChecks === 'function') ? FS.ProTools.runValidationChecks(state) : [];
        if (!checks.length) return '';
        var allOk = checks.every(function(x) { return x.ok; });
        return '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:8px;">' +
            '<div><h3 style="margin:0;">স্বয়ংক্রিয় ৫-পয়েন্ট হিসাব যাচাই</h3><div class="muted">গাণিতিক ও ডেটা অখণ্ডতা চেকলিস্ট</div></div>' +
            '<span class="badge ' + (allOk ? 'badge-green' : 'badge-coral') + '">' + (allOk ? '৫/৫ ঠিক ✓' : 'সতর্কতা') + '</span>' +
          '</div>' +
          checks.map(function(ck) {
            return '<div class="audit-check-row">' +
              '<span>' + FS.esc(ck.label) + '</span>' +
              '<strong style="color:' + (ck.ok ? 'var(--accent-green)' : 'var(--accent)') + ';">' + FS.esc(ck.detail) + '</strong>' +
            '</div>';
          }).join('') +
        '</div>';
      })() +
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

    if (document.getElementById('div-global-mode')) {
      document.getElementById('div-global-mode').onchange = function(e) {
        var v = e.target.value;
        slot.querySelectorAll('[data-div-mode]').forEach(function(sel) { sel.value = v; });
      };
    }
    if (document.getElementById('btn-div-run')) {
      document.getElementById('btn-div-run').onclick = function() {
        var ps = Number(document.getElementById('div-per-share').value || 0);
        if (ps <= 0) return FS.UI.toast('প্রতি শেয়ারের লভ্যাংশ ০-এর বেশি দিন');
        var gMode = document.getElementById('div-global-mode') ? document.getElementById('div-global-mode').value : 'reinvest';
        var divAcc = document.getElementById('div-acc') ? document.getElementById('div-acc').value : 'cash';
        var memModes = {};
        var reinCnt = 0, cashCnt = 0;
        slot.querySelectorAll('[data-div-mode]').forEach(function(sel) {
          var mv = sel.value || gMode;
          memModes[sel.getAttribute('data-div-mode')] = mv;
          if (mv === 'cash') cashCnt++; else reinCnt++;
        });
        FS.UI.confirmModal('লভ্যাংশ বণ্টন নিশ্চিত করুন',
          'প্রতি শেয়ারে ' + FS.taka(ps) + ' হারে বণ্টন হবে (মূলধনে যোগ: ' + FS.toBn(reinCnt) + ' জন, নগদ উত্তোলন: ' + FS.toBn(cashCnt) + ' জন)। আপনি কি নিশ্চিত?',
          'হ্যাঁ, বণ্টন করুন',
          async function() {
            await FS.Sync.enqueue(FS.App.activeSomityId, 'dividend_distribute', {
              per_share_amount: ps,
              period: FS.curPeriod(),
              mode: gMode,
              account_type: divAcc,
              member_modes: memModes
            });
            FS.UI.toast('লভ্যাংশ বণ্টন সম্পন্ন (মূলধনে যোগ ও নগদ উত্তোলন সমন্বিত) ✓');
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


  FS._LedgerSchemes = {
    renderCalendarAndReports: renderCalendarAndReports,
    renderTanSomity: renderTanSomity,
    renderDpsFdr: renderDpsFdr,
    renderOfficerHandover: renderOfficerHandover,
    renderDividendAndAudit: renderDividendAndAudit,
    renderMemberOwnPassbook: renderMemberOwnPassbook
  };
})(window);
