(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  var KIND_LABELS = {
    investment: 'সাধারণ বিনিয়োগ',
    bank_fdr: 'ব্যাংক FDR',
    land: 'জমি / সম্পদ'
  };

  function computeDueCountdown(dueDay) {
    var dDay = Math.max(1, Math.min(28, Number(dueDay || 10)));
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var target = new Date(now.getFullYear(), now.getMonth(), dDay);
    if (today.getTime() > target.getTime()) {
      target = new Date(now.getFullYear(), now.getMonth() + 1, dDay);
    }
    var diffDays = Math.max(0, Math.round((target.getTime() - today.getTime()) / 86400000));
    var bnMonths = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
    var dateLabel = FS.toBn(dDay) + ' ' + bnMonths[target.getMonth()];
    return { dueDay: dDay, daysLeft: diffDays, dateLabel: dateLabel, isToday: diffDays === 0 };
  }

  function computeExtended(state, c) {
    var st = (state && state.settings) || {};
    var activeMems = c.activeMembers || [];
    var totalShares = 0;
    activeMems.forEach(function(m) {
      var sh = (m.shares !== undefined && m.shares !== '') ? Math.max(0, Number(m.shares)) : 1;
      if (sh === 0) return;
      var ms = FS.SmartPay ? FS.SmartPay.computeMemberStatus(state, m) : { effectiveShares: sh };
      totalShares += Math.max(0, Number(ms.effectiveShares !== undefined ? ms.effectiveShares : sh));
    });
    var totalPrincipalAll = Math.max(0, Number(c.totalSavings || 0));
    var profitPerShare = totalShares > 0 ? Math.round(c.netProfit / totalShares) : 0;
    var profitPerLakh = totalPrincipalAll > 0 ? Math.round((c.netProfit / totalPrincipalAll) * 100000) : 0;

    var aSum = FS.BankInvest ? FS.BankInvest.computeAssetSummary(state) : { invTotal: 0, fdrTotal: 0, landPaidTotal: 0, landMarketTotal: 0, totalInvested: 0, actualProfit: 0 };
    var banks = (state.bank_accounts || []).filter(function(b) { return b.status !== 'closed'; });
    var bMap = FS.BankInvest ? FS.BankInvest.computeBankBalances(state) : {};
    var totalBankAccountsBal = banks.reduce(function(acc, b) { return acc + Number(bMap[b.bank_id] || 0); }, 0);

    var assetSalePL = 0;
    var sectorMap = {};
    var activeAssets = [];
    (state.assets || []).forEach(function(a) {
      var meta = FS.safeJson ? FS.safeJson(a.meta_json, {}) : {};
      if (Array.isArray(meta.sales)) {
        meta.sales.forEach(function(s) { assetSalePL += Number(s.profit_loss || 0); });
      }
      if (String(a.status) !== 'active') return;
      var paid = Number(a.paid_amount !== undefined && a.paid_amount !== '' ? a.paid_amount : (a.principal || 0));
      activeAssets.push({ asset: a, paid: Math.round(paid) });
      var key = String(a.sector || KIND_LABELS[a.kind] || 'অন্যান্য বিনিয়োগ');
      if (!sectorMap[key]) sectorMap[key] = { sector: key, kind: a.kind, count: 0, amount: 0, profit: 0 };
      sectorMap[key].count++;
      sectorMap[key].amount += Math.round(paid);
      sectorMap[key].profit += Math.round(Number(a.actual_profit || 0));
    });
    var sectorList = Object.keys(sectorMap).map(function(k) { return sectorMap[k]; })
      .sort(function(a, b) { return b.amount - a.amount; });

    var totalInvestDisplay = Math.max(c.assetNetInvested, aSum.totalInvested);
    var totalIncome = Math.round(Number(c.totalOfficeIn || 0) + Number(c.totalInvestProfit || 0) + Number(c.totalFines || 0));
    var totalExpense = Math.round(Number(c.totalOfficeOut || 0) + Number(c.totalInvestLoss || 0));
    var totalArrears = (c.defaulters || []).reduce(function(acc, d) { return acc + Number(d.due || 0); }, 0);
    var countdown = computeDueCountdown(st.due_day || 10);

    return {
      totalShares: Number(totalShares.toFixed(2)),
      profitPerShare: profitPerShare,
      profitPerLakh: profitPerLakh,
      aSum: aSum,
      banks: banks,
      bMap: bMap,
      totalBankAccountsBal: Math.round(totalBankAccountsBal),
      assetSalePL: Math.round(assetSalePL),
      landCapitalSpent: aSum.landPaidTotal,
      sectorList: sectorList,
      activeAssets: activeAssets,
      totalInvestDisplay: Math.round(totalInvestDisplay),
      totalIncome: totalIncome,
      totalExpense: totalExpense,
      totalArrears: Math.round(totalArrears),
      countdown: countdown
    };
  }

  function renderHeroKpisHtml(c, ext) {
    return '<div class="kpi-grid-4">' +
      '<div class="kpi-hero kpi-green">' +
        '<small>মোট সম্পদ (তহবিল)</small>' +
        '<strong>' + FS.taka(c.totalFund) + '</strong>' +
        '<span>নগদ + বিনিয়োগ + ঋণ পাওনা</span>' +
      '</div>' +
      '<div class="kpi-hero kpi-blue">' +
        '<small>নগদ + ৪ ওয়ালেট</small>' +
        '<strong>' + FS.taka(c.liquidTotal) + '</strong>' +
        '<span>নগদ, বিকাশ, নগদ অ্যাপ, ব্যাংক</span>' +
      '</div>' +
      '<div class="kpi-hero kpi-purple">' +
        '<small>মোট বিনিয়োগ</small>' +
        '<strong>' + FS.taka(ext.totalInvestDisplay) + '</strong>' +
        '<span>প্রকল্প + FDR + জমি</span>' +
      '</div>' +
      '<div class="kpi-hero kpi-gold">' +
        '<small>বণ্টনযোগ্য নিট লাভ</small>' +
        '<strong>' + FS.taka(c.netProfit) + '</strong>' +
        '<span>প্রতি শেয়ারে: ' + (ext.totalShares > 0 ? FS.taka(ext.profitPerShare) : '—') + '</span>' +
      '</div>' +
    '</div>';
  }

  function renderMemberCountdownAndFinanceHtml(state, myMem, c, ext) {
    if (!myMem) return '';
    var isZeroShare = myMem.shares !== undefined && myMem.shares !== '' && Number(myMem.shares) === 0;
    var ms = (!isZeroShare && FS.SmartPay) ? FS.SmartPay.computeMemberStatus(state, myMem) : null;
    var myPrin = Math.round(c.memberPrincipal[myMem.member_id] || 0);
    var myDiv = Math.round(c.memberDividend[myMem.member_id] || 0);
    var myShares = isZeroShare ? 0 : (ms ? Number(ms.effectiveShares || myMem.shares || 1) : Number(myMem.shares || 1));
    var myEstDiv = myShares > 0 ? Math.max(0, Math.round(myShares * ext.profitPerShare)) : 0;
    var myGrandTotal = myPrin + myDiv;
    var cd = ext.countdown;

    var cdHtml = '';
    if (!isZeroShare && ms) {
      var daysTxt = cd.isToday ? 'আজই শেষ দিন!' : ('আর ' + FS.toBn(cd.daysLeft) + ' দিন বাকি');
      cdHtml = '<div class="countdown-strip">' +
        '<div>' +
          '<div style="font-weight:700;font-size:13px;">আগামী কিস্তির শেষ তারিখ: ' + FS.esc(cd.dateLabel) + '</div>' +
          '<div class="muted" style="font-size:11.5px;">' + daysTxt + ' • মাসিক হার: <strong>' + FS.taka(ms.currentRate) + '</strong>' + (ms.dueAmount > 0 ? (' • বকেয়া: <strong style="color:var(--accent);">' + FS.taka(ms.dueAmount) + '</strong>') : ' • হালনাগাদ ✓') + '</div>' +
        '</div>' +
        '<button id="hm-countdown-pay" class="btn btn-sm btn-coral" style="white-space:nowrap;">কিস্তি পাঠান</button>' +
      '</div>';
    }

    var finCardHtml = '<div class="neo-card" style="padding:13px;">' +
      '<div class="row-between" style="margin-bottom:8px;">' +
        '<div><strong>আমার ব্যক্তিগত আর্থিক সারাংশ</strong><div class="muted">' + FS.esc(myMem.name) + ' • #' + FS.esc(FS.padMemberNo(myMem.member_no)) + '</div></div>' +
        (isZeroShare ? '<span class="badge badge-blue">ম্যানেজার (০ শেয়ার)</span>' : '<span class="badge badge-green">শেয়ার: ' + FS.toBn(myShares) + '</span>') +
      '</div>' +
      '<div class="home-hub-tiles" style="margin-top:6px;">' +
        '<div class="home-hub-tile"><small>আমার মূল জমা</small><b style="color:var(--accent-blue);">' + FS.taka(myPrin) + '</b></div>' +
        '<div class="home-hub-tile"><small>সর্বমোট পাওনা (জমা+লভ্যাংশ)</small><b style="color:var(--accent-green);">' + FS.taka(myGrandTotal) + '</b></div>' +
        '<div class="home-hub-tile"><small>শেয়ার প্রতি সম্ভাব্য লাভ</small><b>' + (ext.totalShares > 0 ? FS.taka(ext.profitPerShare) : '—') + '</b></div>' +
        '<div class="home-hub-tile"><small>আমার সম্ভাব্য লভ্যাংশ</small><b style="color:#D97706;">' + (myDiv > 0 ? (FS.taka(myDiv) + ' (বণ্টিত)') : FS.taka(myEstDiv)) + '</b></div>' +
      '</div>' +
      (ms
        ? '<div class="home-hub-line"><span class="muted">পরিশোধিত মাস</span><strong>' + FS.esc(ms.paidThroughLabel) + '</strong></div>' +
          '<div class="home-hub-line"><span class="muted">বকেয়া / অগ্রিম অবস্থান</span><strong style="color:' + (ms.dueAmount > 0 ? 'var(--accent)' : 'var(--accent-green)') + ';">' +
            (ms.dueAmount > 0 ? ('বকেয়া ' + FS.taka(ms.dueAmount) + ' (' + FS.toBn(ms.dueMonths) + ' মাস)') : (ms.advanceAmount > 0 ? ('অগ্রিম ' + FS.taka(ms.advanceAmount) + ' (' + FS.toBn(ms.advanceMonths) + ' মাস)') : 'হালনাগাদ ✓')) +
          '</strong></div>'
        : '') +
    '</div>';

    return cdHtml + finCardHtml;
  }

  function renderFiveHubsHtml(state, c, ext, showAdminFeatures) {
    var bankRowsHtml = showAdminFeatures && ext.banks.length
      ? ext.banks.slice(0, 6).map(function(b) {
          return '<div class="home-hub-line"><span>' + FS.esc(b.bank_name) + (b.acct_last4 ? (' (..' + FS.esc(b.acct_last4) + ')') : '') + '</span><strong>' + FS.taka(ext.bMap[b.bank_id] || 0) + '</strong></div>';
        }).join('')
      : '';

    return '' +
      // Hub 1: Bank & Cash
      '<details class="home-hub">' +
        '<summary><span class="home-hub-bar" style="background:#2EA3F2;"></span><span class="home-hub-title"><b>ব্যাংক ও নগদ (৪ ওয়ালেট)</b><small>হাতে নগদ + বিকাশ + নগদ অ্যাপ + ব্যাংক</small></span><span class="home-hub-val">' + FS.taka(c.liquidTotal) + '</span></summary>' +
        '<div class="home-hub-body">' +
          '<div class="home-hub-tiles">' +
            '<div class="home-hub-tile"><small>হাতে নগদ</small><b>' + FS.taka(c.wallets.cash) + '</b></div>' +
            '<div class="home-hub-tile"><small>ব্যাংক ওয়ালেট</small><b>' + FS.taka(c.wallets.bank) + '</b></div>' +
            '<div class="home-hub-tile"><small>বিকাশ</small><b>' + FS.taka(c.wallets.bkash) + '</b></div>' +
            '<div class="home-hub-tile"><small>নগদ অ্যাপ</small><b>' + FS.taka(c.wallets.nagad) + '</b></div>' +
          '</div>' +
          bankRowsHtml +
          (showAdminFeatures
            ? '<div class="home-hub-actions"><button class="btn btn-sm btn-blue" data-hub-nav="bank">ব্যাংক হিসাব ও লেনদেন</button><button class="btn btn-sm btn-gold" data-hub-nav="reports">রিপোর্ট কেন্দ্র</button></div>'
            : '') +
        '</div>' +
      '</details>' +

      // Hub 2: Investments (General + FDR + Land + Loan Receivable)
      '<details class="home-hub">' +
        '<summary><span class="home-hub-bar" style="background:#7C3AED;"></span><span class="home-hub-title"><b>বিনিয়োগ — সব এক জায়গায়</b><small>সাধারণ বিনিয়োগ + FDR + জমি</small></span><span class="home-hub-val">' + FS.taka(ext.totalInvestDisplay) + '</span></summary>' +
        '<div class="home-hub-body">' +
          '<div class="home-hub-tiles">' +
            '<div class="home-hub-tile"><small>সাধারণ বিনিয়োগ</small><b>' + FS.taka(ext.aSum.invTotal) + '</b></div>' +
            '<div class="home-hub-tile"><small>সক্রিয় FDR</small><b>' + FS.taka(ext.aSum.fdrTotal) + '</b></div>' +
            '<div class="home-hub-tile"><small>জমিতে পরিশোধিত</small><b>' + FS.taka(ext.aSum.landPaidTotal) + '</b></div>' +
            '<div class="home-hub-tile"><small>ঋণ পাওনা</small><b>' + FS.taka(c.totalLoansReceivable) + '</b></div>' +
          '</div>' +
          (showAdminFeatures
            ? '<div class="home-hub-actions"><button class="btn btn-sm btn-blue" data-hub-nav="invest">বিনিয়োগ ও বিক্রয়</button><button class="btn btn-sm" data-hub-nav="bank">ব্যাংক / FDR</button><button class="btn btn-sm" data-hub-nav="loans">ঋণ / হাওলাত</button></div>'
            : '') +
        '</div>' +
      '</details>' +

      // Hub 3: Profit & Loss + Per-Share & Per-Lakh Profit
      '<details class="home-hub">' +
        '<summary><span class="home-hub-bar" style="background:#D97706;"></span><span class="home-hub-title"><b>লাভ-ক্ষতির হিসাব (এ পর্যন্ত)</b><small>আয় − খরচ = নিট লাভ • শেয়ার প্রতি লাভ</small></span><span class="home-hub-val" style="color:var(--accent-green);">' + FS.taka(c.netProfit) + '</span></summary>' +
        '<div class="home-hub-body">' +
          '<div class="home-hub-tiles">' +
            '<div class="home-hub-tile"><small>বিনিয়োগ থেকে লাভ</small><b style="color:var(--accent-green);">' + FS.taka(c.totalInvestProfit) + '</b></div>' +
            '<div class="home-hub-tile"><small>অন্যান্য আয় ও জরিমানা</small><b>' + FS.taka(c.totalOfficeIn + c.totalFines) + '</b></div>' +
            '<div class="home-hub-tile"><small>মোট খরচ ও ক্ষতি</small><b style="color:var(--accent);">' + FS.taka(ext.totalExpense) + '</b></div>' +
            '<div class="home-hub-tile"><small>নিট বণ্টনযোগ্য লাভ</small><b style="color:var(--accent-green);">' + FS.taka(c.netProfit) + '</b></div>' +
          '</div>' +
          '<div class="home-hub-line"><span>শেয়ার প্রতি লাভ (' + FS.toBn(ext.totalShares) + ' শেয়ার)</span><strong style="color:var(--accent-green);">' + (ext.totalShares > 0 ? FS.taka(ext.profitPerShare) : '—') + '</strong></div>' +
          '<div class="home-hub-line"><span>প্রতি ১ লক্ষ টাকা জমায় লাভ</span><strong style="color:var(--accent-blue);">' + (c.totalSavings > 0 ? FS.taka(ext.profitPerLakh) : '—') + '</strong></div>' +
          '<div class="home-hub-line"><span>সম্পদ বিক্রয়ে লাভ/ক্ষতি (ধরা আছে)</span><strong>' + FS.taka(ext.assetSalePL) + '</strong></div>' +
          '<div class="home-hub-line"><span>জমিতে মূলধনী ব্যয় (লাভ থেকে বাদ নয়)</span><strong>' + FS.taka(ext.landCapitalSpent) + '</strong></div>' +
          (showAdminFeatures
            ? '<div class="home-hub-actions"><button class="btn btn-sm btn-gold" data-hub-nav="audit">লভ্যাংশ বণ্টন</button><button class="btn btn-sm btn-green" data-hub-nav="income">+ আয়</button><button class="btn btn-sm btn-danger" data-hub-nav="expense">− খরচ</button></div>'
            : '') +
        '</div>' +
      '</details>' +

      // Hub 4: Members & Installments
      '<details class="home-hub">' +
        '<summary><span class="home-hub-bar" style="background:#10B981;"></span><span class="home-hub-title"><b>সদস্য ও কিস্তি (' + FS.toBn(c.period) + ')</b><small>সদস্য, মাসিক আদায় ও বকেয়া</small></span><span class="home-hub-val">' + FS.taka(c.totalSavings) + '</span></summary>' +
        '<div class="home-hub-body">' +
          '<div class="home-hub-tiles">' +
            '<div class="home-hub-tile"><small>সক্রিয় সদস্য</small><b>' + FS.toBn(c.activeMembers.length) + ' জন</b></div>' +
            '<div class="home-hub-tile"><small>মোট শেয়ার</small><b>' + FS.toBn(ext.totalShares) + ' টি</b></div>' +
            '<div class="home-hub-tile"><small>চলতি মাসে আদায়</small><b style="color:var(--accent-green);">' + FS.taka(c.collectedMonthly) + '</b></div>' +
            '<div class="home-hub-tile"><small>' + (showAdminFeatures ? 'চলতি বকেয়া' : 'পরিশোধিত / বাকি') + '</small><b style="color:var(--accent);">' + (showAdminFeatures ? FS.taka(ext.totalArrears) : (FS.toBn(c.paidCount) + ' / ' + FS.toBn(c.unpaidCount) + ' জন')) + '</b></div>' +
          '</div>' +
          (showAdminFeatures
            ? '<div class="home-hub-actions"><button class="btn btn-sm btn-coral" data-hub-nav="collect">+ নতুন জমা</button><button class="btn btn-sm btn-blue" data-hub-nav="members">সদস্য তালিকা</button><button class="btn btn-sm" data-hub-nav="policy">নীতিমালা ও জরিমানা</button></div>'
            : '<div class="home-hub-actions"><button class="btn btn-sm btn-coral" data-hub-nav="self_pay">কিস্তি পাঠান</button><button class="btn btn-sm btn-blue" data-hub-nav="my_passbook">আমার পাসবই</button></div>') +
        '</div>' +
      '</details>' +

      // Hub 5: Loans (Receivable & Payable)
      '<details class="home-hub">' +
        '<summary><span class="home-hub-bar" style="background:#FA5238;"></span><span class="home-hub-title"><b>ঋণ / হাওলাত (' + FS.toBn(c.activeLoansCount) + 'টি চলমান)</b><small>সমিতির পাওনা ও সমিতির দেনা</small></span><span class="home-hub-val">' + FS.taka(c.totalLoansReceivable) + '</span></summary>' +
        '<div class="home-hub-body">' +
          '<div class="home-hub-tiles">' +
            '<div class="home-hub-tile"><small>সমিতির পাওনা (Given)</small><b style="color:var(--accent-blue);">' + FS.taka(c.totalLoansReceivable) + '</b></div>' +
            '<div class="home-hub-tile"><small>সমিতির দেনা (Taken)</small><b style="color:var(--accent);">' + FS.taka(c.totalLoansPayable) + '</b></div>' +
          '</div>' +
          '<div class="home-hub-actions">' +
            (showAdminFeatures
              ? '<button class="btn btn-sm btn-blue" data-hub-nav="loans">ঋণ ও হাওলাত ব্যবস্থাপনা</button>'
              : '<button class="btn btn-sm btn-coral" data-hub-nav="my_loans">আমার ঋণ ও আবেদন</button>') +
          '</div>' +
        '</div>' +
      '</details>';
  }

  function renderInvestmentSectorCardHtml(ext, showAdminFeatures) {
    var rows = ext.sectorList || [];
    return '<div class="neo-card">' +
      '<div class="row-between" style="margin-bottom:8px;">' +
        '<div><strong>সমিতির বর্তমান বিনিয়োগের খাত</strong><div class="muted">কোন খাতে কত টাকা বিনিয়োগ আছে (লাইভ)</div></div>' +
        '<span class="badge badge-blue">' + FS.taka(ext.aSum.totalInvested) + '</span>' +
      '</div>' +
      (rows.length === 0
        ? '<div class="neo-inset muted-center">এখনো কোনো সক্রিয় বিনিয়োগ, FDR বা জমি যুক্ত হয়নি।</div>'
        : rows.map(function(s) {
            return '<div class="home-hub-line">' +
              '<div><strong>' + FS.esc(s.sector) + '</strong> <span class="muted">(' + FS.toBn(s.count) + 'টি)</span>' +
              (s.profit !== 0 ? '<div class="muted" style="font-size:11px;">প্রকৃত লাভ/ক্ষতি: ' + FS.taka(s.profit) + '</div>' : '') + '</div>' +
              '<strong style="color:var(--accent-blue);">' + FS.taka(s.amount) + '</strong>' +
            '</div>';
          }).join('')) +
      (showAdminFeatures
        ? '<button class="btn btn-sm btn-blue" style="width:100%;margin-top:8px;" data-hub-nav="invest">সব বিনিয়োগ ও জমির বিস্তারিত দেখুন →</button>'
        : '') +
    '</div>';
  }

  function renderAllMetricsFoldHtml(state, c, ext, showAdminFeatures) {
    var items = [
      ['সক্রিয় সদস্য', FS.toBn(c.activeMembers.length) + ' জন', '#10B981'],
      ['সদস্যদের মোট জমা', FS.taka(c.totalSavings), '#2EA3F2'],
      ['নিট বণ্টনযোগ্য লাভ', FS.taka(c.netProfit), '#D97706'],
      ['বণ্টিত লভ্যাংশ', FS.taka(c.totalDividend), '#7C3AED'],
      [showAdminFeatures ? 'চলতি কিস্তি বকেয়া' : 'বাকি সদস্য', showAdminFeatures ? FS.taka(ext.totalArrears) : (FS.toBn(c.unpaidCount) + ' জন'), '#FA5238'],
      ['এই মাসে কিস্তি আদায়', FS.taka(c.collectedMonthly), '#10B981'],
      ['মোট আয় (লাভ+জরিমানা)', FS.taka(ext.totalIncome), '#10B981'],
      ['মোট খরচ ও ক্ষতি', FS.taka(ext.totalExpense), '#DC2626'],
      ['মোট বিনিয়োগ', FS.taka(ext.totalInvestDisplay), '#7C3AED'],
      ['মোট সক্রিয় শেয়ার', FS.toBn(ext.totalShares) + ' টি', '#7C3AED'],
      ['ব্যাংক ব্যালেন্স', FS.taka(c.wallets.bank), '#2EA3F2'],
      ['ঋণ পাওনা (Given)', FS.taka(c.totalLoansReceivable), '#2EA3F2'],
      ['ঋণ দেনা (Taken)', FS.taka(c.totalLoansPayable), '#D97706']
    ];
    return '<details class="neo-fold" style="margin-bottom:12px;">' +
      '<summary><span>সব সূচক (১৩টি বিস্তারিত মেট্রিক)</span><span class="muted">দেখুন ▾</span></summary>' +
      '<div class="metrics-grid-13">' +
        items.map(function(it) {
          return '<div class="metric-mini" style="border-top-color:' + it[2] + ';"><small>' + it[0] + '</small><b>' + it[1] + '</b></div>';
        }).join('') +
      '</div>' +
    '</details>';
  }

  function renderBackupReminderHtml(state) {
    var lastBk = Number((state.somity_meta && state.somity_meta.last_backup_at) || 0);
    var isOwnerOrSa = state.role === 'owner' || (FS.Auth && FS.Auth.isAppAdmin());
    if (!isOwnerOrSa) return '';
    var stale = !lastBk || (Date.now() - lastBk) > (7 * 86400000);
    return '<div class="glass-card row-between" style="padding:10px 13px;margin-bottom:12px;border-left:4px solid ' + (stale ? '#F59E0B' : '#10B981') + ';">' +
      '<div style="font-size:12px;"><strong>' + (lastBk ? ('শেষ ক্লাউড ব্যাকআপ: ' + FS.formatDateBn(lastBk)) : 'এখনো কোনো ক্লাউড ব্যাকআপ নেওয়া হয়নি') + '</strong>' +
        '<div class="muted">' + (stale ? 'নিরাপত্তার জন্য এখনই ১-ট্যাপে ব্যাকআপ নিয়ে রাখুন' : 'ড্রাইভে ৮-স্লট স্মার্ট ব্যাকআপ সুরক্ষিত আছে ✓') + '</div></div>' +
      '<button id="hm-quick-backup" class="btn btn-sm ' + (stale ? 'btn-gold' : 'btn-green') + '" style="white-space:nowrap;">ব্যাকআপ নিন</button>' +
    '</div>';
  }

  function renderAdminQuickGrid8Html(state, isStaff, isAdmin) {
    return '<div class="neo-card" style="padding:13px;">' +
      '<div class="row-between" style="margin-bottom:4px;"><strong>দ্রুত কাজ (১ ক্লিকে)</strong><span class="muted">অ্যাডমিন কমান্ড</span></div>' +
      '<div class="quick-grid-8">' +
        (isStaff ? '<button id="qa-collect" class="btn btn-sm btn-coral">' + FSIcons.svg('plus', 14) + ' কিস্তি / জমা</button>' : '<button id="qa-ledger" class="btn btn-sm btn-blue">হিসাব ও অডিট</button>') +
        (isStaff ? '<button id="qa-bulk-collect" class="btn btn-sm btn-green">' + FSIcons.svg('check', 14) + ' বাল্ক আদায়</button>' : '<button id="qa-hub" class="btn btn-sm btn-gold">আমার দায়িত্ব</button>') +
        (isAdmin ? '<button id="hm-qa-add-mem" class="btn btn-sm btn-blue">+ সদস্য যোগ</button>' : '<button class="btn btn-sm" data-hub-nav="members">সদস্য তালিকা</button>') +
        '<button id="hm-qa-invest" class="btn btn-sm" data-hub-nav="invest">বিনিয়োগ / জমি</button>' +
        '<button id="hm-qa-bank" class="btn btn-sm" data-hub-nav="bank">ব্যাংক / FDR</button>' +
        '<button id="hm-qa-loan" class="btn btn-sm" data-hub-nav="loans">ঋণ / হাওলাত</button>' +
        (isStaff ? '<button id="qa-expense" class="btn btn-sm btn-danger">− খরচ এন্ট্রি</button>' : '<button id="qa-hub" class="btn btn-sm btn-gold">অ্যাডমিন হাব</button>') +
        '<button id="hm-qa-report" class="btn btn-sm btn-gold" data-hub-nav="reports">রিপোর্ট কেন্দ্র</button>' +
      '</div>' +
      '<div class="grid-2" style="gap:7px;margin-top:8px;">' +
        '<button id="hm-qa-verify" class="btn btn-sm">রসিদ যাচাই</button>' +
        '<button id="hm-qa-calc" class="btn btn-sm">ঋণ ক্যালকুলেটর</button>' +
      '</div>' +
      (isStaff ? '<button id="qa-hub" class="btn btn-sm" style="width:100%;margin-top:7px;">' + FSIcons.svg('settings', 14) + (state.role === 'owner' ? ' অ্যাডমিন হাব ও ব্যাকআপ' : ' আমার দায়িত্ব হাব') + '</button>' : '') +
    '</div>';
  }

  function bindHubEvents(container, state) {
    if (!container) return;
    if (document.getElementById('hm-qa-verify') && FS._DayTools) {
      document.getElementById('hm-qa-verify').onclick = function() { FS._DayTools.openReceiptVerifierModal(state); };
    }
    if (document.getElementById('hm-qa-calc') && FS._DayTools) {
      document.getElementById('hm-qa-calc').onclick = function() { FS._DayTools.openLoanCalculatorModal(state); };
    }
    if (document.getElementById('hm-countdown-pay') && FS.SmartPay) {
      document.getElementById('hm-countdown-pay').onclick = function() { FS.SmartPay.openSelfPayModal(state); };
    }
    if (document.getElementById('hm-qa-add-mem')) {
      document.getElementById('hm-qa-add-mem').onclick = function() {
        FS.MembersPolicy.setSubTab('members');
        FS.App.switchTab('somity');
        setTimeout(function() {
          var b = document.getElementById('btn-add-shadow');
          if (b) b.click();
        }, 120);
      };
    }
    if (document.getElementById('hm-quick-backup')) {
      document.getElementById('hm-quick-backup').onclick = async function() {
        var btn = document.getElementById('hm-quick-backup');
        btn.disabled = true; btn.textContent = 'হচ্ছে...';
        var r = await FS.Api.call('backup_create', { somity_id: FS.App.activeSomityId });
        btn.disabled = false; btn.textContent = 'ব্যাকআপ নিন';
        FS.UI.toast(r.ok ? (r.message || 'স্মার্ট ব্যাকআপ সম্পন্ন ✓') : (r.error || 'ব্যর্থ'));
        if (r.ok) FS.App.refreshActive(true);
      };
    }
    container.querySelectorAll('[data-hub-nav]').forEach(function(btn) {
      btn.onclick = function() {
        var target = btn.getAttribute('data-hub-nav');
        if (target === 'bank') {
          if (FS.BankInvest) FS.BankInvest.setSubView('banks');
          FS.Ledger.setSubTab('bankinvest'); FS.App.switchTab('ledger');
        } else if (target === 'invest') {
          if (FS.BankInvest) FS.BankInvest.setSubView('invest');
          FS.Ledger.setSubTab('bankinvest'); FS.App.switchTab('ledger');
        } else if (target === 'loans') {
          FS.Ledger.setSubTab('loans'); FS.App.switchTab('ledger');
        } else if (target === 'audit') {
          FS.Ledger.setSubTab('audit'); FS.App.switchTab('ledger');
        } else if (target === 'collect') {
          FS.Ledger.openAddTxModal(state);
        } else if (target === 'income') {
          FS.Ledger.openAddTxModal(state, '', '', 'office_income');
        } else if (target === 'expense') {
          FS.Ledger.openAddTxModal(state, '', '', 'office_expense');
        } else if (target === 'members') {
          FS.MembersPolicy.setSubTab('members'); FS.App.switchTab('somity');
        } else if (target === 'policy') {
          FS.MembersPolicy.setSubTab('policy'); FS.App.switchTab('somity');
        } else if (target === 'reports') {
          if (FS.Reports && FS.Reports.openReportCenterModal) FS.Reports.openReportCenterModal(state);
        } else if (target === 'self_pay') {
          if (FS.SmartPay) FS.SmartPay.openSelfPayModal(state);
        } else if (target === 'my_passbook') {
          FS.Ledger.setSubTab('my_passbook'); FS.App.switchTab('ledger');
        } else if (target === 'my_loans') {
          FS.Ledger.setSubTab('my_loans'); FS.App.switchTab('ledger');
        }
      };
    });
  }

  FS._HomeHubs = {
    computeDueCountdown: computeDueCountdown,
    computeExtended: computeExtended,
    renderHeroKpisHtml: renderHeroKpisHtml,
    renderMemberCountdownAndFinanceHtml: renderMemberCountdownAndFinanceHtml,
    renderFiveHubsHtml: renderFiveHubsHtml,
    renderInvestmentSectorCardHtml: renderInvestmentSectorCardHtml,
    renderAllMetricsFoldHtml: renderAllMetricsFoldHtml,
    renderBackupReminderHtml: renderBackupReminderHtml,
    renderAdminQuickGrid8Html: renderAdminQuickGrid8Html,
    bindHubEvents: bindHubEvents
  };
})(window);
