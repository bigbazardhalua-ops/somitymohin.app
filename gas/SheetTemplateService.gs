/**
 * SheetTemplateService.gs - v1.2.0 Human-Ready Standalone Dual-Layer Sheet Engine & Approval-Gated Handover
 * Builds 5 Visible Bangla Summary Sheets + Individual Per-Member Ledger Sheets (<=100 members) while keeping _DB tabs hidden.
 */

var TECHNICAL_DB_TABS_ = [
  'Meta_Settings', 'Policies', 'Policy_Acks', 'Accounts_Summary',
  'Members', 'Ledger', 'Loans', 'Schemes_And_Tan', 'Chat_Messages', 'Audit_Log',
  'Payment_Channels', 'Payment_Requests', 'Bank_Requests',
  'Bank_Accounts', 'Bank_Txns', 'Investments_And_Land', 'Governance_Records'
];

var HUMAN_SUMMARY_TABS_ = [
  'এক নজরে',
  'মাসিক কিস্তি ও বকেয়া',
  'বিনিয়োগ ও লভ্যাংশ বণ্টন',
  'সদস্য প্রোফাইল ও নমিনি',
  'সদস্য স্টেটমেন্ট কার্ড'
];

var MAX_INDIVIDUAL_MEMBER_SHEETS_ = 100;

function sanitizeSheetTabName_(memberNo, name) {
  var prefix = padMemberNo_(memberNo);
  var clean = String(name || 'সদস্য')
    .replace(/[:\\/?*\[\]']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 22);
  return prefix + '_' + (clean || 'সদস্য');
}

function quoteSheetRef_(tabName) {
  return "'" + String(tabName || '').replace(/'/g, "''") + "'";
}

function getOrCreateCleanSheet_(ss, name) {
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
  } else {
    try { sh.showSheet(); } catch (e) {}
    sh.clear();
    try { sh.clearConditionalFormatRules(); } catch (e) {}
    try { sh.clearDataValidations(); } catch (e) {}
  }
  return sh;
}

function rebuildHumanSheets_(ss, somityId) {
  var settings = loadSomitySettings_(ss);
  var somName = String(settings.name || 'ফ্রেন্ডস সমবায় সমিতি');
  var instAmt = Math.max(10, Number(settings.installment_amount || 500));
  var shareUnitVal = settings.auto_decimal_shares ? Math.max(10, Number(settings.share_unit_value || instAmt)) : instAmt;
  var dueDay = Math.max(1, Math.min(28, Number(settings.due_day || 10)));
  var inviteCode = String(settings.invite_code || '');

  var allMembers = sheetToObjects_(ss.getSheetByName('Members'), 0);
  var activeMembers = allMembers.filter(function(m) { return String(m.status) === 'active'; });
  var allLedger = sheetToObjects_(ss.getSheetByName('Ledger'), 0).filter(function(t) { return String(t.is_voided) !== 'yes'; });
  var allLoans = sheetToObjects_(ss.getSheetByName('Loans'), 0);

  // Use configured Somity start_month first, else earliest ledger period or current month
  var initDepPerShare = Math.max(0, Number(settings.initial_deposit_per_share || 0));
  var startPeriod = settings.start_month ? normalizePeriod_(settings.start_month) : Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM');
  if (!settings.start_month) {
    allLedger.forEach(function(t) {
      var p = normalizePeriod_(t.period);
      if (p && p.length === 7 && p < startPeriod) startPeriod = p;
    });
  }
  var spParts = startPeriod.split('-');
  var startYear = Number(spParts[0]) || new Date().getFullYear();
  var startMonth = Number(spParts[1]) || (new Date().getMonth() + 1);

  var usePerMemberTabs = activeMembers.length <= MAX_INDIVIDUAL_MEMBER_SHEETS_;

  // Assign deterministic unique tab name per member
  var usedNames = {};
  var memberTabMap = {};
  activeMembers.forEach(function(m, idx) {
    var base = sanitizeSheetTabName_(m.member_no || (idx + 1), m.name);
    var unique = base;
    var n = 2;
    while (usedNames[unique] || HUMAN_SUMMARY_TABS_.indexOf(unique) !== -1 || TECHNICAL_DB_TABS_.indexOf(unique) !== -1) {
      unique = base.slice(0, 24) + '_' + n;
      n++;
    }
    usedNames[unique] = true;
    memberTabMap[String(m.member_id)] = unique;
  });

  // Group ledger rows by member_id
  var txByMember = {};
  allLedger.forEach(function(t) {
    var mid = String(t.member_id || '');
    if (!mid) return;
    txByMember[mid] = txByMember[mid] || [];
    txByMember[mid].push(t);
  });

  // 1. Build 5 Visible Summary Sheets FIRST (so spreadsheet always has visible tabs)
  var shDash = buildDashboardSheet_(ss, somName, inviteCode, shareUnitVal, dueDay, activeMembers, memberTabMap, usePerMemberTabs, allLedger);
  buildTrackerSheet_(ss, somName, instAmt, startYear, startMonth, activeMembers, initDepPerShare);
  buildInvestDividendSheet_(ss, somName, activeMembers);
  buildProfileNomineeSheet_(ss, somName, activeMembers);
  buildStatementCardSheet_(ss, somName, inviteCode, activeMembers);

  // 2. Build Individual Per-Member Sheets (if <= 100 members)
  var memberSheetIds = {};
  if (usePerMemberTabs) {
    activeMembers.forEach(function(m, idx) {
      var tabName = memberTabMap[String(m.member_id)];
      var mSh = buildIndividualMemberSheet_(ss, somName, tabName, m, idx, txByMember[String(m.member_id)] || [], shDash.getSheetId());
      memberSheetIds[String(m.member_id)] = mSh.getSheetId();
    });

    // Put clickable internal sheet links in 'এক নজরে' Column C (খতিয়ান ↗)
    activeMembers.forEach(function(m, idx) {
      var gid = memberSheetIds[String(m.member_id)];
      if (gid !== undefined) {
        shDash.getRange(11 + idx, 3).setFormula('=HYPERLINK("#gid=' + gid + '", "খতিয়ান ↗")');
      }
    });
  }

  // 3. Reorder visible summary tabs to positions 1..5
  for (var i = 0; i < HUMAN_SUMMARY_TABS_.length; i++) {
    var s = ss.getSheetByName(HUMAN_SUMMARY_TABS_[i]);
    if (s) {
      ss.setActiveSheet(s);
      ss.moveActiveSheet(i + 1);
    }
  }

  // 4. Hide technical DB tabs cleanly (never delete — app sync uses them!)
  TECHNICAL_DB_TABS_.forEach(function(tName) {
    var dbSh = ss.getSheetByName(tName);
    if (dbSh) {
      try { dbSh.hideSheet(); } catch (e) {}
    }
  });

  return {
    ok: true,
    mode: usePerMemberTabs ? 'full_per_member' : 'lite_summary',
    member_sheets: usePerMemberTabs ? activeMembers.length : 0,
    loans_count: allLoans.length
  };
}

function buildDashboardSheet_(ss, somName, inviteCode, instAmt, dueDay, members, memberTabMap, usePerMemberTabs, allLedger) {
  var sh = getOrCreateCleanSheet_(ss, 'এক নজরে');
  var count = Math.max(1, members.length);
  var startRow = 11;
  var endRow = startRow + count - 1;
  var totalRow = endRow + 1;

  // Title Banner
  sh.getRange('A1:M1').merge().setValue(somName + ' — পূর্ণাঙ্গ ডিজিটাল হিসাব ড্যাশবোর্ড')
    .setBackground('#0F5132').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(14).setHorizontalAlignment('center');
  sh.getRange('A2:M2').merge().setValue('ইনভাইট কোড: ' + inviteCode + '  |  প্রতি শেয়ার কিস্তি: ৳' + instAmt + '  |  শেষ তারিখ: প্রতি মাসের ' + dueDay + ' তারিখ')
    .setBackground('#E8F5EE').setFontColor('#0F5132').setFontSize(10).setHorizontalAlignment('center');

  // 5 KPI Strip
  var kpis = [
    ['A4:C4', 'A5:C5', 'মোট জমাকৃত সঞ্চয় (GROSS DEPOSIT)', '=H' + totalRow, '#145B46'],
    ['D4:E4', 'D5:E5', 'ঋণ / উত্তোলন সমন্বয়', '=I' + totalRow, '#B45309'],
    ['F4:H4', 'F5:H5', 'বর্তমান নিট তহবিল (NET CASH)', '=J' + totalRow, '#1D4ED8'],
    ['I4:K4', 'I5:K5', 'মোট বকেয়া (TOTAL DUE)', '=M' + totalRow, '#DC2626'],
    ['L4:M4', 'L5:M5', 'মোট অর্জিত শেয়ার', '=D' + totalRow, '#6D28D9']
  ];
  kpis.forEach(function(k) {
    sh.getRange(k[0]).merge().setValue(k[2]).setBackground(k[4]).setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(9).setHorizontalAlignment('center');
    sh.getRange(k[1]).merge().setFormula(k[3]).setBackground('#F8FAFC').setFontColor('#0F172A').setFontWeight('bold').setFontSize(13).setHorizontalAlignment('center');
    if (k[0] !== 'L4:M4') sh.getRange(k[1]).setNumberFormat('৳#,##0');
    else sh.getRange(k[1]).setNumberFormat('0.00');
  });

  // Control Strip (Row 7)
  sh.getRange('A7').setValue('শেয়ার দর:').setFontWeight('bold');
  sh.getRange('B7').setValue(instAmt).setNumberFormat('৳#,##0').setBackground('#FEF3C7').setFontWeight('bold');
  sh.getRange('C7').setValue('সক্রিয় সদস্য:').setFontWeight('bold');
  sh.getRange('D7').setFormula('=COUNTA(B' + startRow + ':B' + endRow + ')').setFontWeight('bold');
  sh.getRange('E7').setValue('হিসাব তারিখ:').setFontWeight('bold');
  sh.getRange('F7').setFormula('=TODAY()').setNumberFormat('yyyy-mm-dd').setFontWeight('bold');

  // Table Headers (Row 9-10)
  sh.getRange('A9:M9').merge().setValue('এক নজরে সকল সদস্যের সমন্বিত হিসাব তালিকা')
    .setBackground('#1E293B').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(11);
  var headers = ['ক্রমিক', 'সদস্যের নাম', 'ব্যক্তিগত শিট', 'শেয়ার সংখ্যা', 'মোবাইল নং', 'রোল', 'এলাকা / শাখা', 'মোট জমা (৳)', 'ঋণ / উত্তোলন (৳)', 'নিট ব্যালেন্স (৳)', 'সর্বশেষ জমা', 'কিস্তি অবস্থা', 'মোট বকেয়া (৳)'];
  sh.getRange(10, 1, 1, headers.length).setValues([headers]).setBackground('#CBD5E1').setFontWeight('bold').setHorizontalAlignment('center');

  // Member Rows
  var depTotals = {}, outTotals = {}, lastDates = {};
  if (!usePerMemberTabs) {
    allLedger.forEach(function(t) {
      var mid = String(t.member_id || '');
      var amt = Number(t.amount || 0);
      if (['installment', 'deposit', 'onetime_capital', 'dividend', 'dividend_reinvest'].indexOf(String(t.type)) !== -1) {
        depTotals[mid] = (depTotals[mid] || 0) + amt;
        lastDates[mid] = Math.max(lastDates[mid] || 0, Number(t.created_at || 0));
      } else if (['withdraw', 'loan_disburse'].indexOf(String(t.type)) !== -1) {
        outTotals[mid] = (outTotals[mid] || 0) + amt;
      }
    });
  }

  var rowsData = [];
  members.forEach(function(m, idx) {
    var r = startRow + idx;
    var trRow = 9 + idx; // Row in 'মাসিক কিস্তি ও বকেয়া'
    var tabName = memberTabMap[String(m.member_id)];
    var qTab = quoteSheetRef_(tabName);
    var depFormula = usePerMemberTabs ? ('=' + qTab + '!H4') : (depTotals[String(m.member_id)] || 0);
    var outFormula = usePerMemberTabs ? ('=' + qTab + '!H5') : (outTotals[String(m.member_id)] || 0);
    var lastFormula = usePerMemberTabs
      ? ('=IF(COUNT(' + qTab + '!B11:B200)>0, MAX(' + qTab + '!B11:B200), "-")')
      : (lastDates[String(m.member_id)] ? Utilities.formatDate(new Date(lastDates[String(m.member_id)]), 'Asia/Dhaka', 'yyyy-MM-dd') : '-');

    rowsData.push([
      padMemberNo_(m.member_no || (idx + 1)),
      String(m.name || ''),
      usePerMemberTabs ? 'খতিয়ান ↗' : 'লাইট মোড',
      '=IF($B$7=0, 0, J' + r + '/$B$7)',
      normalizePhone_(m.phone),
      String(m.role || 'member'),
      String(m.area || 'সাধারণ'),
      depFormula,
      outFormula,
      '=H' + r + '-I' + r,
      lastFormula,
      "='মাসিক কিস্তি ও বকেয়া'!K" + trRow,
      "='মাসিক কিস্তি ও বকেয়া'!I" + trRow
    ]);
  });

  if (rowsData.length) {
    sh.getRange(startRow, 1, rowsData.length, 1).setNumberFormat('@');
    sh.getRange(startRow, 5, rowsData.length, 1).setNumberFormat('@');
    sh.getRange(startRow, 1, rowsData.length, 13).setValues(rowsData);
    sh.getRange(startRow, 4, rowsData.length, 1).setNumberFormat('0.00');
    sh.getRange(startRow, 8, rowsData.length, 3).setNumberFormat('৳#,##0');
    sh.getRange(startRow, 11, rowsData.length, 1).setNumberFormat('yyyy-mm-dd');
    sh.getRange(startRow, 13, rowsData.length, 1).setNumberFormat('৳#,##0');
  }

  // Dynamic TOTAL Row
  var totVals = [
    'মোট', '', '', '=SUM(D' + startRow + ':D' + endRow + ')', '', '', '',
    '=SUM(H' + startRow + ':H' + endRow + ')',
    '=SUM(I' + startRow + ':I' + endRow + ')',
    '=SUM(J' + startRow + ':J' + endRow + ')',
    '', '', '=SUM(M' + startRow + ':M' + endRow + ')'
  ];
  sh.getRange(totalRow, 1, 1, 13).setValues([totVals]).setBackground('#DCFCE7').setFontWeight('bold');
  sh.getRange(totalRow, 4).setNumberFormat('0.00');
  sh.getRange(totalRow, 8, 1, 3).setNumberFormat('৳#,##0');
  sh.getRange(totalRow, 13).setNumberFormat('৳#,##0');

  sh.setFrozenRows(10);
  return sh;
}

function buildTrackerSheet_(ss, somName, instAmt, startYear, startMonth, members, initDepPerShare) {
  var defInitPerShare = Math.max(0, Number(initDepPerShare || 0));
  var sh = getOrCreateCleanSheet_(ss, 'মাসিক কিস্তি ও বকেয়া');
  var monthsCount = 24;
  var totalCols = 11 + monthsCount;

  sh.getRange(1, 1, 1, 14).merge().setValue(somName + ' — মাসভিত্তিক কিস্তি ও বকেয়া ট্র্যাকার')
    .setBackground('#0F5132').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(13);
  sh.getRange('A4').setValue('শুরুর মাস:').setFontWeight('bold');
  sh.getRange('B4').setValue(new Date(startYear, startMonth - 1, 1)).setNumberFormat('yyyy-MM').setBackground('#FEF3C7').setFontWeight('bold');
  sh.getRange('D4').setValue('চলমান মাস:').setFontWeight('bold');
  sh.getRange('E4').setFormula('=DATE(YEAR(TODAY()), MONTH(TODAY()), 1)').setNumberFormat('yyyy-MM').setFontWeight('bold');
  sh.getRange('G4').setValue('অতিবাহিত মাস:').setFontWeight('bold');
  sh.getRange('I4').setFormula('=MAX(1, (YEAR(E4)-YEAR(B4))*12+(MONTH(E4)-MONTH(B4))+1)').setFontWeight('bold').setBackground('#DBEAFE');

  var hdrs = ['ক্রমিক', 'সদস্যের নাম', 'শেয়ার প্যাকেজ', 'প্রারম্ভিক জমা (৳)', 'মাসিক কিস্তি (৳)', 'পরিশোধিত (মাস)', 'বকেয়া মাস', 'অগ্রিম মাস', 'মোট বকেয়া (৳)', 'অগ্রিম টাকা (৳)', 'বর্তমান স্ট্যাটাস'];
  for (var mIdx = 0; mIdx < monthsCount; mIdx++) {
    hdrs.push(new Date(startYear, startMonth - 1 + mIdx, 1));
  }
  sh.getRange(8, 1, 1, totalCols).setValues([hdrs]).setBackground('#CBD5E1').setFontWeight('bold').setHorizontalAlignment('center');
  sh.getRange(8, 12, 1, monthsCount).setNumberFormat('MMM-yy');

  var rows = [];
  members.forEach(function(m, idx) {
    var r = 9 + idx;
    var dashRow = 11 + idx;
    var shPkg = (m.shares !== undefined && m.shares !== '') ? Math.max(0, Number(m.shares)) : 1;
    var mCfg = {};
    try { mCfg = JSON.parse(String(m.config_json || '{}')); } catch (e) {}
    var mInitDep = (mCfg.initial_onetime !== undefined && Number(mCfg.initial_onetime) > 0) ? Number(mCfg.initial_onetime) : (shPkg * defInitPerShare);
    var mRate = shPkg === 0 ? 0 : ((mCfg.monthly_rate && Number(mCfg.monthly_rate) > 0) ? Number(mCfg.monthly_rate) : (shPkg * instAmt));
    var row = [
      padMemberNo_(m.member_no || (idx + 1)),
      String(m.name || ''),
      shPkg,
      mInitDep,
      mRate,
      "=IF(E" + r + "=0, 0, MAX(0, INT(('এক নজরে'!H" + dashRow + "-D" + r + ")/E" + r + ")))",
      "=IF(C" + r + "=0, 0, MAX(0, $I$4-F" + r + "))",
      "=IF(C" + r + "=0, 0, MAX(0, F" + r + "-$I$4))",
      "=G" + r + "*E" + r,
      "=H" + r + "*E" + r,
      '=IF(C' + r + '=0,"ম্যানেজার/রিজার্ভ",IF(G' + r + '>0,G' + r + '&" মাস বকেয়া",IF(H' + r + '>0,H' + r + '&" মাস অগ্রিম","হালনাগাদ")))'
    ];
    for (var mi = 1; mi <= monthsCount; mi++) {
      row.push('=IF($C' + r + '=0,"-",IF($F' + r + '>=' + mi + ',"✔",IF(' + mi + '<=$I$4,"✖","·")))');
    }
    rows.push(row);
  });

  if (rows.length) {
    sh.getRange(9, 1, rows.length, 1).setNumberFormat('@');
    sh.getRange(9, 1, rows.length, totalCols).setValues(rows);
    sh.getRange(9, 4, rows.length, 2).setNumberFormat('৳#,##0');
    sh.getRange(9, 9, rows.length, 2).setNumberFormat('৳#,##0');
    sh.getRange(9, 12, rows.length, monthsCount).setHorizontalAlignment('center');
  }

  sh.setFrozenRows(8);
  sh.setFrozenColumns(2);
  return sh;
}

function buildInvestDividendSheet_(ss, somName, members) {
  var sh = getOrCreateCleanSheet_(ss, 'বিনিয়োগ ও লভ্যাংশ বণ্টন');
  var count = Math.max(1, members.length);
  var dashTotalRow = 11 + count;

  sh.getRange('A1:I1').merge().setValue(somName + ' — তহবিল বিনিয়োগ ও লভ্যাংশ বণ্টন')
    .setBackground('#0F5132').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(13);

  sh.getRange('A4:I4').merge().setValue('১. তহবিল ও মুনাফা বণ্টন কন্ট্রোল প্যানেল (What-If সিমুলেটর)')
    .setBackground('#1E293B').setFontColor('#FFFFFF').setFontWeight('bold');

  var totInvested = 0, totRealProfit = 0;
  try {
    var invList = sheetToObjects_(ss.getSheetByName('Investments_And_Land'), 0);
    invList.forEach(function(a) {
      if (String(a.status) === 'active') totInvested += Number(a.paid_amount || a.principal || 0);
      totRealProfit += Number(a.actual_profit || 0);
    });
  } catch (e) {}
  var panel = [
    ['মোট বিনিয়োগযোগ্য নিট তহবিল:', '', "='এক নজরে'!J" + dashTotalRow, '', 'অর্জিত বাস্তব নিট মুনাফা (৳):', '', totRealProfit],
    ['বিনিয়োগকৃত মূলধন (৳):', '', totInvested, '', 'সম্ভাব্য মুনাফা (What-If টেস্ট):', '', 0],
    ['হাতে থাকা অব্যবহৃত নগদ:', '', '=C5-C6', '', 'মোট বণ্টনযোগ্য লভ্যাংশ:', '', '=G5+G6-G8'],
    ['মোট সক্রিয় শেয়ার সংখ্যা:', '', "='এক নজরে'!D" + dashTotalRow, '', 'রিজার্ভ ফান্ড কর্তন (৳):', '', 0]
  ];
  sh.getRange(5, 1, 4, 7).setValues(panel);
  sh.getRange('C5:C7').setNumberFormat('৳#,##0').setFontWeight('bold');
  sh.getRange('C8').setNumberFormat('0.00').setFontWeight('bold');
  sh.getRange('G5:G8').setNumberFormat('৳#,##0').setFontWeight('bold');
  sh.getRange('G6').setBackground('#FEF3C7');
  sh.getRange('G8').setBackground('#FEF3C7');

  sh.getRange('A9:D9').merge().setValue('প্রতি শেয়ারে প্রাপ্য লভ্যাংশ (Dividend / Share):').setFontWeight('bold');
  sh.getRange('E9').setFormula('=IF(C8=0, 0, G7/C8)').setNumberFormat('৳#,##0.00').setBackground('#DCFCE7').setFontWeight('bold');

  sh.getRange('A11:I11').merge().setValue('২. শেয়ার অনুপাতে সদস্যদের লভ্যাংশ বণ্টন তালিকা')
    .setBackground('#1E293B').setFontColor('#FFFFFF').setFontWeight('bold');
  var hdrs = ['ক্রমিক', 'সদস্যের নাম', 'নিট মূলধন (৳)', 'অর্জিত শেয়ার', 'মালিকানা (%)', 'শেয়ার প্রতি লাভ', 'বকেয়া স্ট্যাটাস', 'প্রাপ্য লভ্যাংশ (৳)', 'মুনাফাসহ মোট (৳)'];
  sh.getRange(12, 1, 1, 9).setValues([hdrs]).setBackground('#CBD5E1').setFontWeight('bold').setHorizontalAlignment('center');

  var rows = [];
  members.forEach(function(m, idx) {
    var r = 13 + idx;
    var dr = 11 + idx;
    rows.push([
      padMemberNo_(m.member_no || (idx + 1)),
      String(m.name || ''),
      "='এক নজরে'!J" + dr,
      "='এক নজরে'!D" + dr,
      "=IF($C$8=0, 0, D" + r + "/$C$8)",
      "=$E$9",
      '=IF(\'এক নজরে\'!M' + dr + '>0, "বকেয়া: ৳"&TEXT(\'এক নজরে\'!M' + dr + ',"#,##0"), "পূর্ণ অংশ প্রাপ্য")',
      "=D" + r + "*$E$9",
      "=C" + r + "+H" + r
    ]);
  });
  if (rows.length) {
    sh.getRange(13, 1, rows.length, 1).setNumberFormat('@');
    sh.getRange(13, 1, rows.length, 9).setValues(rows);
    sh.getRange(13, 3, rows.length, 1).setNumberFormat('৳#,##0');
    sh.getRange(13, 4, rows.length, 1).setNumberFormat('0.00');
    sh.getRange(13, 5, rows.length, 1).setNumberFormat('0.0%');
    sh.getRange(13, 6, rows.length, 1).setNumberFormat('৳#,##0.00');
    sh.getRange(13, 8, rows.length, 2).setNumberFormat('৳#,##0');
  }
  sh.setFrozenRows(12);
  return sh;
}

function buildProfileNomineeSheet_(ss, somName, members) {
  var sh = getOrCreateCleanSheet_(ss, 'সদস্য প্রোফাইল ও নমিনি');
  sh.getRange('A1:I1').merge().setValue(somName + ' — সদস্য প্রোফাইল ও নমিনি তালিকা')
    .setBackground('#0F5132').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(13);

  var hdrs = ['ক্রমিক', 'সদস্যের নাম', 'মোবাইল নং', 'NID নম্বর', 'পেশা', 'ঠিকানা / এলাকা', 'শেয়ার', 'নমিনির নাম', 'সম্পর্ক', 'নমিনি NID', 'নমিনি মোবাইল', 'অংশ (%)'];
  sh.getRange(3, 1, 1, 12).setValues([hdrs]).setBackground('#CBD5E1').setFontWeight('bold').setHorizontalAlignment('center');

  var rows = members.map(function(m, idx) {
    var nom = {};
    var kyc = {};
    try { nom = JSON.parse(String(m.nominee_json || '{}')); } catch (e) {}
    try { kyc = JSON.parse(String(m.kyc_json || '{}')); } catch (e) {}
    return [
      padMemberNo_(m.member_no || (idx + 1)),
      String(m.name || ''),
      normalizePhone_(m.phone),
      String(kyc.nid || '-'),
      String(kyc.profession || '-'),
      String(kyc.address || m.area || 'সাধারণ'),
      Math.max(1, Number(m.shares || 1)),
      String(kyc.nominee_name || nom.name || '-'),
      String(kyc.nominee_relation || nom.relation || '-'),
      String(kyc.nominee_nid || '-'),
      normalizePhone_(kyc.nominee_phone || nom.phone || '') || '-',
      String(kyc.nominee_percent !== undefined ? kyc.nominee_percent : 100) + '%'
    ];
  });
  if (rows.length) {
    sh.getRange(4, 1, rows.length, 1).setNumberFormat('@');
    sh.getRange(4, 3, rows.length, 2).setNumberFormat('@');
    sh.getRange(4, 10, rows.length, 2).setNumberFormat('@');
    sh.getRange(4, 1, rows.length, 12).setValues(rows);
  }
  sh.setFrozenRows(3);
  return sh;
}

function buildStatementCardSheet_(ss, somName, inviteCode, members) {
  var sh = getOrCreateCleanSheet_(ss, 'সদস্য স্টেটমেন্ট কার্ড');
  var count = Math.max(1, members.length);
  var endRow = 11 + count - 1;
  var firstMemberName = members.length ? String(members[0].name || '') : '';

  sh.getRange('A1:F1').merge().setValue(somName + ' — সদস্য ব্যক্তিগত স্টেটমেন্ট কার্ড')
    .setBackground('#0F5132').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(13).setHorizontalAlignment('center');
  sh.getRange('A2:F2').merge().setValue('ইনভাইট কোড: ' + inviteCode + '  |  ড্রপডাউন থেকে যেকোনো সদস্য সিলেক্ট করে প্রিন্ট/PDF করুন')
    .setBackground('#E8F5EE').setFontColor('#0F5132').setHorizontalAlignment('center');

  sh.getRange('A4').setValue('সদস্য নির্বাচন করুন:').setFontWeight('bold');
  sh.getRange('C4').setValue(firstMemberName).setBackground('#FEF3C7').setFontWeight('bold');
  try {
    var nameRange = ss.getSheetByName('এক নজরে').getRange('B11:B' + endRow);
    var rule = SpreadsheetApp.newDataValidation().requireValueInRange(nameRange, true).build();
    sh.getRange('C4').setDataValidation(rule);
  } catch (e) {}
  sh.getRange('E4').setValue('ইস্যু তারিখ:').setFontWeight('bold');
  sh.getRange('F4').setFormula('=TODAY()').setNumberFormat('yyyy-mm-dd');

  var rngNames = "'এক নজরে'!$B$11:$B$" + endRow;
  var cardRows = [
    ['সদস্য নম্বর (ID)', '=IFERROR(INDEX(\'এক নজরে\'!$A$11:$A$' + endRow + ', MATCH($C$4, ' + rngNames + ', 0)), "-")'],
    ['সদস্যের নাম', '=$C$4'],
    ['মোবাইল নম্বর', '=IFERROR(INDEX(\'এক নজরে\'!$E$11:$E$' + endRow + ', MATCH($C$4, ' + rngNames + ', 0)), "-")'],
    ['এলাকা / শাখা', '=IFERROR(INDEX(\'এক নজরে\'!$G$11:$G$' + endRow + ', MATCH($C$4, ' + rngNames + ', 0)), "-")'],
    ['১. মোট জমাকৃত সঞ্চয় (Gross Deposit)', '=IFERROR(INDEX(\'এক নজরে\'!$H$11:$H$' + endRow + ', MATCH($C$4, ' + rngNames + ', 0)), 0)'],
    ['২. ঋণ / উত্তোলন সমন্বয় (Loan/Adj.)', '=IFERROR(INDEX(\'এক নজরে\'!$I$11:$I$' + endRow + ', MATCH($C$4, ' + rngNames + ', 0)), 0)'],
    ['৩. বর্তমান নিট ব্যালেন্স (Net Balance)', '=IFERROR(INDEX(\'এক নজরে\'!$J$11:$J$' + endRow + ', MATCH($C$4, ' + rngNames + ', 0)), 0)'],
    ['৪. অর্জিত মোট শেয়ার সংখ্যা', '=IFERROR(INDEX(\'এক নজরে\'!$D$11:$D$' + endRow + ', MATCH($C$4, ' + rngNames + ', 0)), 0)'],
    ['৫. কিস্তির বর্তমান অবস্থা', '=IFERROR(INDEX(\'এক নজরে\'!$L$11:$L$' + endRow + ', MATCH($C$4, ' + rngNames + ', 0)), "-")'],
    ['৬. মোট বকেয়া টাকা (Due)', '=IFERROR(INDEX(\'এক নজরে\'!$M$11:$M$' + endRow + ', MATCH($C$4, ' + rngNames + ', 0)), 0)']
  ];
  sh.getRange('A6:F6').merge().setValue('ব্যক্তিগত হিসাব সারসংক্ষেপ').setBackground('#1E293B').setFontColor('#FFFFFF').setFontWeight('bold');
  for (var i = 0; i < cardRows.length; i++) {
    var rr = 7 + i;
    sh.getRange(rr, 1, 1, 3).merge().setValue(cardRows[i][0]).setFontWeight('bold');
    sh.getRange(rr, 4, 1, 3).merge().setFormula(cardRows[i][1]).setHorizontalAlignment('right');
    if (i >= 4 && i <= 6 || i === 9) sh.getRange(rr, 4).setNumberFormat('৳#,##0');
    if (i === 7) sh.getRange(rr, 4).setNumberFormat('0.00');
  }
  return sh;
}

function buildIndividualMemberSheet_(ss, somName, tabName, member, idx, txList, dashSheetId) {
  var sh = getOrCreateCleanSheet_(ss, tabName);
  var dashRow = 11 + idx;
  var maxRow = Math.max(80, 11 + txList.length + 25);

  sh.getRange('A1:H1').merge().setValue(somName + ' — সদস্য লেজার: ' + String(member.name || ''))
    .setBackground('#0F5132').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(13);
  sh.getRange('I1:J1').merge().setFormula('=HYPERLINK("#gid=' + dashSheetId + '", "← এক নজরে")')
    .setBackground('#DCFCE7').setFontColor('#0F5132').setFontWeight('bold').setHorizontalAlignment('center');

  // Top Summary Block (Rows 4-7)
  sh.getRange('A4:B4').merge().setValue('সদস্য নম্বর:').setFontWeight('bold');
  sh.getRange('C4:D4').merge().setNumberFormat('@').setValue(padMemberNo_(member.member_no || (idx + 1))).setFontWeight('bold');
  sh.getRange('A5:B5').merge().setValue('সদস্যের নাম:').setFontWeight('bold');
  sh.getRange('C5:D5').merge().setValue(String(member.name || ''));
  sh.getRange('A6:B6').merge().setValue('মোবাইল নং:').setFontWeight('bold');
  sh.getRange('C6:D6').merge().setFormula("='এক নজরে'!E" + dashRow);
  sh.getRange('A7:B7').merge().setValue('কিস্তি অবস্থা:').setFontWeight('bold');
  sh.getRange('C7:D7').merge().setFormula("='এক নজরে'!L" + dashRow + '&" (বকেয়া: ৳"&TEXT(\'এক নজরে\'!M' + dashRow + ',"#,##0")&")"');

  sh.getRange('F4:G4').merge().setValue('মোট জমা (Gross Deposit):').setFontWeight('bold');
  sh.getRange('H4:J4').merge().setFormula('=SUMIF(F11:F' + maxRow + ', ">0")').setNumberFormat('৳#,##0').setBackground('#DCFCE7').setFontWeight('bold');
  sh.getRange('F5:G5').merge().setValue('ঋণ / উত্তোলন সমন্বয়:').setFontWeight('bold');
  sh.getRange('H5:J5').merge().setFormula('=-SUMIF(F11:F' + maxRow + ', "<0")+SUM(H11:H' + maxRow + ')').setNumberFormat('৳#,##0').setBackground('#FEF3C7').setFontWeight('bold');
  sh.getRange('F6:G6').merge().setValue('বর্তমান নিট ব্যালেন্স:').setFontWeight('bold');
  sh.getRange('H6:J6').merge().setFormula('=H4-H5').setNumberFormat('৳#,##0').setBackground('#DBEAFE').setFontWeight('bold');
  sh.getRange('F7:G7').merge().setValue('মোট শেয়ার সংখ্যা:').setFontWeight('bold');
  sh.getRange('H7:J7').merge().setFormula("=IF('এক নজরে'!$B$7=0, 0, H6/'এক নজরে'!$B$7)").setNumberFormat('0.00').setFontWeight('bold');

  // Transaction Table Header (Rows 9-10)
  sh.getRange('A9:J9').merge().setValue('লেনদেনের বিস্তারিত বিবরণ (TRANSACTION LEDGER)')
    .setBackground('#1E293B').setFontColor('#FFFFFF').setFontWeight('bold');
  var hdrs = ['ক্রমিক', 'জমার তারিখ', 'মাস / বিবরণ', 'মাধ্যম / রসিদ নং', 'শেয়ার সংখ্যা', 'জমা টাকা (৳)', 'ধারের তারিখ', 'ধার / ঋণ (৳)', 'চলমান ব্যালেন্স (৳)', 'মন্তব্য'];
  sh.getRange(10, 1, 1, 10).setValues([hdrs]).setBackground('#CBD5E1').setFontWeight('bold').setHorizontalAlignment('center');

  // Populate Transactions + Pre-fill Live Running Balance Formulas down to maxRow
  var sortedTx = txList.slice().sort(function(a, b) { return Number(a.created_at || 0) - Number(b.created_at || 0); });
  var totalRows = maxRow - 10;
  var grid = [];
  for (var i = 0; i < totalRows; i++) {
    var r = 11 + i;
    var shareF = '=IF(F' + r + '="","",IF(\'এক নজরে\'!$B$7=0,0,F' + r + '/\'এক নজরে\'!$B$7))';
    var balF = '=IF(AND(F' + r + '="",H' + r + '=""),"",SUM($F$11:F' + r + ')-SUM($H$11:H' + r + '))';
    if (i < sortedTx.length) {
      var tx = sortedTx[i];
      var dStr = tx.created_at ? Utilities.formatDate(new Date(Number(tx.created_at)), 'Asia/Dhaka', 'yyyy-MM-dd') : '';
      var isIn = ['installment', 'deposit', 'onetime_capital', 'dividend', 'dividend_reinvest', 'loan_repay', 'fine'].indexOf(String(tx.type)) !== -1;
      var isOut = ['withdraw', 'loan_disburse'].indexOf(String(tx.type)) !== -1;
      var depVal = isIn ? Number(tx.amount || 0) : '';
      var outVal = isOut ? Number(tx.amount || 0) : '';
      grid.push([
        i + 1,
        isIn ? dStr : '',
        normalizePeriod_(tx.period) + ' (' + String(tx.type) + ')',
        String(tx.account_type || 'cash') + ' / ' + String(tx.tx_id || ''),
        shareF,
        depVal,
        isOut ? dStr : '',
        outVal,
        balF,
        String(tx.note || '')
      ]);
    } else {
      grid.push(['', '', '', '', shareF, '', '', '', balF, '']);
    }
  }
  sh.getRange(11, 3, totalRows, 1).setNumberFormat('@');
  sh.getRange(11, 1, totalRows, 10).setValues(grid);
  sh.getRange(11, 5, totalRows, 1).setNumberFormat('0.00');
  sh.getRange(11, 6, totalRows, 1).setNumberFormat('৳#,##0');
  sh.getRange(11, 8, totalRows, 2).setNumberFormat('৳#,##0');
  sh.setFrozenRows(10);
  return sh;
}

function appendTxToMemberSheet_(ss, memberId, tx) {
  if (!memberId || !tx) return;
  var mSh = ss.getSheetByName('Members');
  var mRow = findRowByCol_(mSh, 0, memberId);
  if (!mRow) return;
  var tabName = sanitizeSheetTabName_(mRow.values[4], mRow.values[3]);
  var sh = ss.getSheetByName(tabName);
  if (!sh) return;

  // Find first empty transaction row starting at row 11 (checking col F and col H)
  var vals = sh.getRange(11, 6, 190, 3).getValues();
  var targetRow = 11;
  for (var i = 0; i < vals.length; i++) {
    if (vals[i][0] === '' && vals[i][2] === '') {
      targetRow = 11 + i;
      break;
    }
  }
  var seq = targetRow - 10;
  var dStr = Utilities.formatDate(new Date(Number(tx.created_at || Date.now())), 'Asia/Dhaka', 'yyyy-MM-dd');
  var isIn = ['installment', 'deposit', 'onetime_capital', 'dividend', 'dividend_reinvest', 'loan_repay', 'fine'].indexOf(String(tx.type)) !== -1;
  var isOut = ['withdraw', 'loan_disburse'].indexOf(String(tx.type)) !== -1;

  sh.getRange(targetRow, 1).setValue(seq);
  sh.getRange(targetRow, 2).setValue(isIn ? dStr : '');
  sh.getRange(targetRow, 3).setNumberFormat('@').setValue(normalizePeriod_(tx.period) + ' (' + String(tx.type) + ')');
  sh.getRange(targetRow, 4).setValue(String(tx.account_type || 'cash') + ' / ' + String(tx.tx_id || ''));
  if (isIn) sh.getRange(targetRow, 6).setValue(Number(tx.amount || 0));
  if (isOut) {
    sh.getRange(targetRow, 7).setValue(dStr);
    sh.getRange(targetRow, 8).setValue(Number(tx.amount || 0));
  }
  sh.getRange(targetRow, 10).setValue(String(tx.note || ''));
}

/* ==================== APPROVAL-GATED STANDALONE HANDOVER ENGINE ==================== */

function ensureHandoverSheet_(master) {
  var sh = master.getSheetByName('Sheet_Handovers');
  if (!sh) {
    sh = master.insertSheet('Sheet_Handovers');
    sh.appendRow([
      'req_id', 'somity_id', 'somity_name', 'requester_id', 'requester_name',
      'requester_phone', 'include_kyc', 'note', 'status', 'copy_url',
      'xlsx_url', 'file_id', 'admin_note', 'reviewed_by', 'created_at', 'updated_at'
    ]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function handleSheetRebuild_(user, body) {
  var somityId = String(body.somity_id || '');
  if (!isAppAdmin_(user)) {
    var perm = requireRole_(user.user_id, somityId, ['owner']);
    if (!perm.ok) return perm;
  }
  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  var res = rebuildHumanSheets_(ctx.ss, somityId);
  appendAudit_(ctx.ss, user, 'SHEET_REBUILD', somityId, res);
  return {
    ok: true,
    mode: res.mode,
    member_sheets: res.member_sheets,
    message: '৫টি সারসংক্ষেপ ও ' + res.member_sheets + 'টি ব্যক্তিগত সদস্য শিট সফলভাবে আপডেট হয়েছে ✓'
  };
}

function handleSheetHandoverRequest_(user, body) {
  var somityId = String(body.somity_id || '');
  var isSuper = isAppAdmin_(user);
  if (!isSuper) {
    var perm = requireRole_(user.user_id, somityId, ['owner']);
    if (!perm.ok) return perm;
  }
  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };

  var master = getMasterSS_();
  var hSh = ensureHandoverSheet_(master);
  var rows = hSh.getDataRange().getValues();
  for (var i = rows.length - 1; i >= 1; i--) {
    if (String(rows[i][1]) === somityId && String(rows[i][8]) === 'pending') {
      return { ok: false, error: 'এই সমিতির একটি শিট হ্যান্ডওভার আবেদন ইতিমধ্যেই অ্যাডমিন অনুমোদনের অপেক্ষায় (Pending) আছে।' };
    }
  }

  var reqId = 'HO_' + Date.now();
  var includeKyc = body.include_kyc ? 'yes' : 'no';
  var note = String(body.note || '').slice(0, 240);
  var now = Date.now();

  appendPlainTextRow_(hSh, [
    reqId, somityId, ctx.name, user.user_id, user.name,
    user.phone, includeKyc, note, 'pending', '', '', '', '', '', now, now
  ], [5]);

  // If App Super Admin requests directly, approve & generate immediately
  if (isSuper) {
    return handleAdminHandoverReview_(user, { req_id: reqId, decision: 'approve', admin_note: 'Super Admin সরাসরি অনুমোদিত' });
  }

  appendAudit_(ctx.ss, user, 'HANDOVER_REQUEST', reqId, { include_kyc: includeKyc });
  clearAdminOverviewCache_();
  pushAdminPingEvent_('app_admin', reqId, 'handover_req', user.user_id, somityId, ctx.name);
  return {
    ok: true,
    req_id: reqId,
    status: 'pending',
    message: 'স্ট্যান্ডঅ্যালোন শিটের আবেদন পাঠানো হয়েছে। অ্যাপ অ্যাডমিন অনুমোদন দিলেই ডাউনলোড বাটন চালু হবে।'
  };
}

function handleSheetHandoverStatus_(user, body) {
  var somityId = String(body.somity_id || '');
  if (!isAppAdmin_(user)) {
    var perm = requireRole_(user.user_id, somityId, ['owner', 'admin']);
    if (!perm.ok) return perm;
  }
  var master = getMasterSS_();
  var hSh = ensureHandoverSheet_(master);
  var rows = hSh.getDataRange().getValues();
  var latest = null;
  for (var i = rows.length - 1; i >= 1; i--) {
    if (String(rows[i][1]) === somityId) {
      var st = String(rows[i][8] || 'pending');
      latest = {
        req_id: String(rows[i][0]),
        somity_id: String(rows[i][1]),
        somity_name: String(rows[i][2]),
        include_kyc: String(rows[i][6]) === 'yes',
        note: String(rows[i][7] || ''),
        status: st,
        // STRICT GATE: Only return download URLs when status === 'approved'
        copy_url: st === 'approved' ? String(rows[i][9] || '') : '',
        xlsx_url: st === 'approved' ? String(rows[i][10] || '') : '',
        admin_note: String(rows[i][12] || ''),
        reviewed_by: String(rows[i][13] || ''),
        created_at: Number(rows[i][14] || 0),
        updated_at: Number(rows[i][15] || 0)
      };
      break;
    }
  }
  return { ok: true, handover: latest };
}

function listAllHandoverRequests_(master) {
  var hSh = ensureHandoverSheet_(master);
  var rows = hSh.getDataRange().getValues();
  var out = [];
  for (var i = rows.length - 1; i >= 1; i--) {
    out.push({
      req_id: String(rows[i][0]),
      somity_id: String(rows[i][1]),
      somity_name: String(rows[i][2]),
      requester_name: String(rows[i][4]),
      requester_phone: normalizePhone_(rows[i][5]),
      include_kyc: String(rows[i][6]) === 'yes',
      note: String(rows[i][7] || ''),
      status: String(rows[i][8] || 'pending'),
      copy_url: String(rows[i][9] || ''),
      xlsx_url: String(rows[i][10] || ''),
      admin_note: String(rows[i][12] || ''),
      created_at: Number(rows[i][14] || 0),
      updated_at: Number(rows[i][15] || 0)
    });
  }
  return out;
}

function handleAdminHandoverReview_(user, body) {
  var gate = requireAppAdmin_(user);
  if (!gate.ok) return gate;

  var reqId = String(body.req_id || '');
  var decision = String(body.decision || 'approve'); // approve | reject | revoke
  var adminNote = String(body.admin_note || '').slice(0, 240);

  var master = getMasterSS_();
  var hSh = ensureHandoverSheet_(master);
  var rowObj = findRowByCol_(hSh, 0, reqId);
  if (!rowObj) return { ok: false, error: 'হ্যান্ডওভার আবেদন পাওয়া যায়নি' };

  var r = rowObj.values;
  var somityId = String(r[1]);
  var includeKyc = String(r[6]) === 'yes';
  var now = Date.now();

  if (decision === 'reject') {
    hSh.getRange(rowObj.rowIndex, 9, 1, 8).setValues([['rejected', '', '', '', adminNote || 'অ্যাডমিন বাতিল করেছেন', user.name, r[14], now]]);
    clearAdminOverviewCache_();
    return { ok: true, status: 'rejected', message: 'হ্যান্ডওভার আবেদন বাতিল করা হয়েছে।' };
  }

  if (decision === 'revoke') {
    var oldFileId = String(r[11] || '');
    if (oldFileId) {
      try { DriveApp.getFileById(oldFileId).setTrashed(true); } catch (e) {}
    }
    hSh.getRange(rowObj.rowIndex, 9, 1, 8).setValues([['revoked', '', '', '', adminNote || 'ডাউনলোড অ্যাক্সেস প্রত্যাহার করা হয়েছে', user.name, r[14], now]]);
    return { ok: true, status: 'revoked', message: 'আগের হ্যান্ডওভার লিংক বাতিল (Revoke) করা হয়েছে।' };
  }

  // APPROVE: Rebuild fresh human sheets -> Make clean standalone copy -> Delete hidden DB tabs -> Enable copy & xlsx links!
  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  rebuildHumanSheets_(ctx.ss, somityId);

  var somFolder = DriveApp.getFolderById(ctx.folder_id);
  var hoIter = somFolder.getFoldersByName('Handovers');
  var hoFolder = hoIter.hasNext() ? hoIter.next() : somFolder.createFolder('Handovers');

  var stamp = Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyyMMdd_HHmm');
  var copyName = ctx.name + '_Standalone_Sheet_' + stamp;
  var copiedFile = DriveApp.getFileById(ctx.sheet_id).makeCopy(copyName, hoFolder);
  try {
    var hoFiles = [];
    var hoIt = hoFolder.getFiles();
    while (hoIt.hasNext()) hoFiles.push(hoIt.next());
    hoFiles.sort(function(a, b) { return b.getDateCreated().getTime() - a.getDateCreated().getTime(); });
    for (var hi = 2; hi < hoFiles.length; hi++) { try { hoFiles[hi].setTrashed(true); } catch (e2) {} }
  } catch (e) {}
  var copiedSs = SpreadsheetApp.openById(copiedFile.getId());

  // Strip ALL internal technical DB sheets from the standalone handover copy
  var toRemove = TECHNICAL_DB_TABS_.slice();
  if (!includeKyc) toRemove.push('সদস্য প্রোফাইল ও নমিনি');
  toRemove.forEach(function(tabName) {
    var t = copiedSs.getSheetByName(tabName);
    if (t && copiedSs.getSheets().length > 1) {
      try { copiedSs.deleteSheet(t); } catch (e) {}
    }
  });

  // Allow Owner to copy into their own Google Drive or download .xlsx
  try {
    copiedFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {}

  var copyId = copiedFile.getId();
  var copyUrl = 'https://docs.google.com/spreadsheets/d/' + copyId + '/copy';
  var xlsxUrl = 'https://docs.google.com/spreadsheets/d/' + copyId + '/export?format=xlsx';

  hSh.getRange(rowObj.rowIndex, 9, 1, 8).setValues([['approved', copyUrl, xlsxUrl, copyId, adminNote || 'অনুমোদিত', user.name, r[14], now]]);

  appendAudit_(ctx.ss, user, 'HANDOVER_APPROVED', reqId, { include_kyc: includeKyc });
  updatePingCache_(somityId, 'notice', user.name, '', user.user_id, 'notice', '');

  clearAdminOverviewCache_();
  return {
    ok: true,
    status: 'approved',
    copy_url: copyUrl,
    xlsx_url: xlsxUrl,
    message: 'স্ট্যান্ডঅ্যালোন শিট অনুমোদিত ও প্রস্তুত হয়েছে ✓'
  };
}
