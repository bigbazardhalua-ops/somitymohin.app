(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  FS.Reports = {
    computeReceiptCode: function(tx) {
      if (!tx) return '';
      var seed = String(tx.tx_id || '') + '|' + String(tx.amount || 0) + '|' + String(tx.created_at || 0);
      return computeReceiptHash(seed);
    },

    openAgmReportBookModal: function(state) {
      var st = (state && state.settings) || {};
      var c = FS.LedgerCalc ? FS.LedgerCalc.compute(state) : {};
      var ext = FS._HomeHubs ? FS._HomeHubs.computeExtended(state, c) : { totalShares: 0, profitPerShare: 0, profitPerLakh: 0, aSum: {}, banks: [], bMap: {} };
      var curYr = String(new Date().getFullYear());
      var canSeeAllMems = ['owner', 'admin', 'cashier', 'auditor'].indexOf(state.role) !== -1 || FS.hasPerm(state, 'can_view_audit');
      var committee = Array.isArray(st.committee) ? st.committee : [];
      var activeMems = c.activeMembers || [];

      var assetsRows = (state.assets || []).filter(function(a) { return a.status === 'active'; }).map(function(a) {
        var paid = Math.round(Number(a.paid_amount !== undefined && a.paid_amount !== '' ? a.paid_amount : (a.principal || 0)));
        return '<tr><td>' + FS.esc(a.title) + '</td><td>' + FS.esc(a.sector || a.kind) + '</td><td><strong>' + FS.taka(paid) + '</strong></td><td>' + FS.taka(a.actual_profit || 0) + '</td></tr>';
      }).join('') || '<tr><td colspan="4" class="muted-center">কোনো সক্রিয় বিনিয়োগ বা সম্পদ নেই</td></tr>';

      var memRows = canSeeAllMems
        ? activeMems.map(function(m, idx) {
            var pr = Math.round((c.memberPrincipal && c.memberPrincipal[m.member_id]) || 0);
            var dv = Math.round((c.memberDividend && c.memberDividend[m.member_id]) || 0);
            var ms = FS.SmartPay ? FS.SmartPay.computeMemberStatus(state, m) : { effectiveShares: m.shares || 1 };
            return '<tr><td>' + FS.toBn(idx + 1) + '</td><td><strong>' + FS.esc(m.name) + '</strong> (#' + FS.padMemberNo(m.member_no) + ')</td><td>' + FS.toBn(ms.effectiveShares) + '</td><td>' + FS.taka(pr) + '</td><td>' + FS.taka(dv) + '</td><td><strong>' + FS.taka(pr + dv) + '</strong></td></tr>';
          }).join('')
        : '<tr><td colspan="6" class="muted-center">সদস্য তালিকা শুধুমাত্র অ্যাডমিন/কমিটির জন্য দৃশ্যমান (প্রাইভেসি সুরক্ষিত)</td></tr>';

      var sigHtml =
        '<div class="grid-2" style="margin-top:18px;gap:14px;text-align:center;">' +
          '<div class="neo-inset" style="padding:12px;">' +
            (st.seal_data_url ? '<img src="' + FS.esc(st.seal_data_url) + '" width="56" height="56" style="border-radius:10px;object-fit:contain;margin-bottom:4px;" alt="" /><br/>' : '<div style="height:36px;"></div>') +
            '<div style="border-top:1px solid #64748B;padding-top:4px;font-weight:700;font-size:12px;">সভাপতি / প্রতিষ্ঠাতা</div>' +
            '<div class="muted" style="font-size:11px;">' + FS.esc((committee[0] && committee[0].name) || 'স্বাক্ষর ও সিল') + '</div>' +
          '</div>' +
          '<div class="neo-inset" style="padding:12px;">' +
            (st.signature_data_url ? '<img src="' + FS.esc(st.signature_data_url) + '" width="88" height="44" style="object-fit:contain;margin-bottom:4px;" alt="" /><br/>' : '<div style="height:36px;"></div>') +
            '<div style="border-top:1px solid #64748B;padding-top:4px;font-weight:700;font-size:12px;">কোষাধ্যক্ষ / সম্পাদক</div>' +
            '<div class="muted" style="font-size:11px;">' + FS.esc((committee[1] && committee[1].name) || 'স্বাক্ষর ও তারিখ') + '</div>' +
          '</div>' +
        '</div>';

      FS.UI.openModal('বার্ষিক সাধারণ সভা (AGM) রিপোর্ট বই — ' + FS.toBn(curYr),
        '<div style="text-align:center;margin-bottom:12px;">' +
          '<img src="' + FS.esc(st.icon_data_url || './icon-192.png') + '" width="54" height="54" style="border-radius:14px;object-fit:cover;" alt="" />' +
          '<h3 style="margin:6px 0 2px;">' + FS.esc(st.name || 'ফ্রেন্ডস সমবায় সমিতি') + '</h3>' +
          '<div class="muted">বার্ষিক সাধারণ সভা (AGM) পূর্ণাঙ্গ আর্থিক প্রতিবেদন • তারিখ: ' + FS.formatDateBn(Date.now()) + '</div>' +
          '<span class="badge ' + (c.doubleEntryOk ? 'badge-green' : 'badge-coral') + '" style="margin-top:5px;">' + (c.doubleEntryOk ? 'ডাবল-এন্ট্রি ব্যালেন্স ১০০% মিল ✓' : 'ব্যালেন্স অমিল') + '</span>' +
        '</div>' +
        '<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
          '<strong style="display:block;margin-bottom:6px;">১. আর্থিক সারসংক্ষেপ</strong>' +
          '<div class="home-hub-line"><span>সর্বমোট সম্পদ (তহবিল)</span><strong>' + FS.taka(c.totalFund) + '</strong></div>' +
          '<div class="home-hub-line"><span>হাতে নগদ + ৪ ওয়ালেট</span><strong>' + FS.taka(c.liquidTotal) + '</strong></div>' +
          '<div class="home-hub-line"><span>মোট বিনিয়োগ (প্রকল্প + FDR + জমি)</span><strong>' + FS.taka(ext.totalInvestDisplay || c.assetNetInvested) + '</strong></div>' +
          '<div class="home-hub-line"><span>সমিতির ঋণ পাওনা / দেনা</span><strong>' + FS.taka(c.totalLoansReceivable) + ' / ' + FS.taka(c.totalLoansPayable) + '</strong></div>' +
          '<div class="home-hub-line"><span>বণ্টনযোগ্য নিট লাভ (প্রতি শেয়ার: ' + FS.taka(ext.profitPerShare || 0) + ')</span><strong style="color:var(--accent-green);">' + FS.taka(c.netProfit) + '</strong></div>' +
          ((c.welfareBalance || 0) > 0 ? '<div class="home-hub-line"><span>কল্যাণ ও জরুরি তহবিল স্থিতি</span><strong>' + FS.taka(c.welfareBalance) + '</strong></div>' : '') +
        '</div>' +
        '<div style="font-weight:700;margin:8px 0 4px;font-size:13px;">২. সক্রিয় বিনিয়োগ ও সম্পদের বিবরণী</div>' +
        '<div class="tbl-wrap" style="margin-bottom:10px;"><table class="neo-table"><thead><tr><th>শিরোনাম</th><th>খাত</th><th>মূলধন</th><th>লাভ/ক্ষতি</th></tr></thead><tbody>' + assetsRows + '</tbody></table></div>' +
        '<div style="font-weight:700;margin:8px 0 4px;font-size:13px;">৩. সদস্যভিত্তিক মূলধন ও লভ্যাংশ (' + FS.toBn(activeMems.length) + ' জন • ' + FS.toBn(ext.totalShares || 0) + ' শেয়ার)</div>' +
        '<div class="tbl-wrap"><table class="neo-table"><thead><tr><th>#</th><th>সদস্য</th><th>শেয়ার</th><th>মূল জমা</th><th>লভ্যাংশ</th><th>মোট</th></tr></thead><tbody>' + memRows + '</tbody></table></div>' +
        sigHtml +
        '<button id="btn-agm-do-print" class="btn btn-coral no-print" style="width:100%;margin-top:14px;">বার্ষিক AGM রিপোর্ট বই প্রিন্ট / PDF সেভ করুন ✓</button>',
        function() {
          document.getElementById('btn-agm-do-print').onclick = function() { FS.Reports.printStatementPdf(state); };
        }
      );
    },

    openReceiptModal: function(state, tx) {
      var m = (state.members || []).find(function(x) { return x.member_id === tx.member_id; }) || { name: 'সমিতি অফিস', member_no: '-', phone: '' };
      var st = state.settings || {};
      var calc = FS.LedgerCalc ? FS.LedgerCalc.compute(state) : { memberSavings: {} };
      var curBal = m.member_id ? (calc.memberSavings[m.member_id] || 0) : 0;

      FS.UI.openModal('ডিজিটাল লেনদেন রসিদ (PNG)',
        '<div style="text-align:center;"><canvas id="rcpt-canvas" class="receipt-preview-canvas" width="540" height="710"></canvas></div>' +
        '<div class="grid-2" style="margin-top:12px;">' +
          '<button id="btn-rcpt-dl" class="btn btn-coral">' + FSIcons.svg('download', 15) + ' রসিদ সেভ / শেয়ার</button>' +
          '<button id="btn-rcpt-sms" class="btn btn-blue">ফ্রি SMS পাঠান</button>' +
        '</div>' +
        '<div class="grid-2" style="margin-top:8px;">' +
          '<button id="btn-rcpt-wa" class="btn btn-green">WhatsApp বার্তা</button>' +
          '<button id="btn-rcpt-chat" class="btn btn-gold">সমিতি চ্যাটে শেয়ার</button>' +
        '</div>',
        async function() {
          var c = document.getElementById('rcpt-canvas');
          var ctx = c.getContext('2d');

          // Soft Neo-Glass Receipt Background
          var grad = ctx.createLinearGradient(0, 0, 540, 710);
          grad.addColorStop(0, '#F8FBFE');
          grad.addColorStop(1, '#E6EDF5');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 540, 710);

          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 4;
          ctx.strokeRect(18, 18, 504, 674);

          // Top Coral Accent Bar
          var barGrad = ctx.createLinearGradient(18, 18, 522, 18);
          barGrad.addColorStop(0, '#FF8E53');
          barGrad.addColorStop(1, '#FA5238');
          ctx.fillStyle = barGrad;
          ctx.fillRect(18, 18, 504, 12);

          // Dynamic Somity Icon / Logo
          var logoImg = await FS.UI.loadImage(st.icon_data_url || './icon-192.png');
          if (logoImg) {
            ctx.drawImage(logoImg, 40, 44, 54, 54);
          }

          ctx.fillStyle = '#0F172A';
          ctx.font = 'bold 24px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(st.name || 'ফ্রেন্ডস সমবায় সমিতি', 282, 74);
          ctx.fillStyle = '#475569';
          ctx.font = '15px sans-serif';
          ctx.fillText('ডিজিটাল লেনদেন রসিদ • কোড: ' + (st.invite_code || '-'), 282, 100);

          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(40, 118); ctx.lineTo(500, 118); ctx.stroke();

          ctx.textAlign = 'left';
          ctx.font = '17px sans-serif';
          var rows = [
            ['রসিদ নং:', tx.tx_id],
            ['তারিখ:', FS.formatDateBn(tx.created_at)],
            ['সদস্যের নাম:', m.name + ' (#' + m.member_no + ')'],
            ['লেনদেনের ধরন:', (FS.TX_TYPE_LABELS[tx.type] || tx.type) + (String(tx.is_advance) === 'yes' ? ' (অগ্রিম)' : '')],
            ['মাধ্যম:', FS.WALLET_LABELS[tx.account_type] || tx.account_type],
            ['মাস / পিরিয়ড:', FS.toBn(tx.period || '-')],
            ['মোট সঞ্চয় স্থিতি:', m.member_id ? FS.taka(curBal) : '-'],
            ['নোট:', tx.note || '-']
          ];
          var y = 158;
          rows.forEach(function(r) {
            ctx.fillStyle = '#64748B'; ctx.fillText(r[0], 44, y);
            ctx.fillStyle = '#0F172A'; ctx.fillText(String(r[1]).slice(0, 30), 210, y);
            y += 35;
          });

          // Highlighted Amount Pill
          ctx.fillStyle = '#ECFDF5';
          ctx.fillRect(40, 446, 460, 64);
          ctx.strokeStyle = '#10B981';
          ctx.lineWidth = 2;
          ctx.strokeRect(40, 446, 460, 64);
          ctx.fillStyle = '#059669';
          ctx.font = 'bold 27px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('মোট টাকা: ' + FS.taka(tx.amount), 270, 484);

          // Amount in Bangla Words + Offline Verification QR Matrix
          var bnWords = FS.toBanglaWords ? FS.toBanglaWords(tx.amount) : '';
          ctx.fillStyle = '#334155';
          ctx.font = 'bold 13.5px sans-serif';
          ctx.fillText('কথায়: ' + bnWords.slice(0, 48), 270, 532);

          var vrfSeed = String(tx.tx_id || '') + '|' + String(tx.amount || 0) + '|' + String(tx.created_at || 0);
          var vrfCode = computeReceiptHash(vrfSeed);
          drawOfflineQrMatrix(ctx, vrfSeed, 226, 548, 86);
          ctx.fillStyle = '#64748B';
          ctx.font = '11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('যাচাই কোড: ' + vrfCode, 269, 648);

          // Dynamic Official Seal & Admin Signature
          var sealImg = await FS.UI.loadImage(st.seal_data_url);
          if (sealImg) {
            ctx.drawImage(sealImg, 48, 558, 76, 76);
          } else {
            ctx.strokeStyle = '#94A3B8';
            ctx.beginPath(); ctx.arc(86, 596, 33, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = '#64748B'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('অফিশিয়াল', 86, 593); ctx.fillText('সিল', 86, 608);
          }

          var sigImg = await FS.UI.loadImage(st.signature_data_url);
          if (sigImg) {
            ctx.drawImage(sigImg, 365, 562, 124, 46);
          }
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(348, 616); ctx.lineTo(498, 616); ctx.stroke();
          ctx.fillStyle = '#475569';
          ctx.font = '13px sans-serif';
          ctx.textAlign = 'right';
          var commList = Array.isArray(st.committee) ? st.committee : [];
          var cashr = commList.find(function(x) { return String(x.role_title || '').indexOf('কোষাধ্যক্ষ') !== -1; }) || commList[0];
          ctx.fillText(cashr ? (cashr.role_title + ': ' + cashr.name) : ('আদায়কারী: ' + (tx.collected_by || 'এডমিন')), 498, 636);

          var smsMsg = (st.name || 'সমিতি') + ' ডিজিটাল রসিদ: জনাব ' + m.name + ', আপনার ' + FS.taka(tx.amount) + ' (' + (FS.TX_TYPE_LABELS[tx.type] || tx.type) + ') জমা হয়েছে।' + (m.member_id ? ' বর্তমান স্থিতি: ' + FS.taka(curBal) + '।' : '') + ' রসিদ: ' + tx.tx_id;

          document.getElementById('btn-rcpt-dl').onclick = function() {
            var dataUrl = c.toDataURL('image/png');
            if (global.FriendsBridge && typeof global.FriendsBridge.shareReceiptPng === 'function') {
              global.FriendsBridge.shareReceiptPng(dataUrl, 'receipt_' + tx.tx_id + '.png');
            } else {
              var a = document.createElement('a');
              a.href = dataUrl; a.download = 'receipt_' + tx.tx_id + '.png'; a.click();
            }
            FS.UI.toast('PNG রসিদ প্রস্তুত ✓');
          };
          document.getElementById('btn-rcpt-sms').onclick = function() { FS.UI.sendFreeSms(m.phone, smsMsg); };
          document.getElementById('btn-rcpt-wa').onclick = function() { FS.UI.sendFreeWhatsApp(m.phone, smsMsg); };
          document.getElementById('btn-rcpt-chat').onclick = async function() {
            var shareTxt = '[রসিদ] ' + m.name + ' (#' + m.member_no + ') • ' + (FS.TX_TYPE_LABELS[tx.type] || tx.type) + ': ' + FS.taka(tx.amount) + ' (' + (FS.WALLET_LABELS[tx.account_type] || tx.account_type) + ') • নং: ' + tx.tx_id;
            await FS.Sync.enqueue(FS.App.activeSomityId, 'chat_send', { channel: 'general', text: shareTxt });
            FS.UI.closeModal();
            FS.UI.toast('রসিদটি সমিতির গ্রুপ চ্যাটে শেয়ার হয়েছে ✓');
            FS.App.switchTab('chat');
            FS.App.refreshActive(false);
          };
        }
      );
    },

    exportExcel: function(state) {
      var calc = FS.LedgerCalc.compute(state);
      var memMap = {};
      (state.members || []).forEach(function(m) { memMap[m.member_id] = m.name; });

      var ledgerRows = [['রসিদ নং', 'তারিখ', 'সদস্য', 'ধরন', 'টাকা', 'মাধ্যম', 'পিরিয়ড', 'অগ্রিম', 'আদায়কারী', 'নোট']];
      (state.ledger || []).forEach(function(t) {
        if (String(t.is_voided) === 'yes') return;
        ledgerRows.push([
          t.tx_id, FS.formatDateBn(t.created_at), memMap[t.member_id] || 'সমিতি অফিস',
          FS.TX_TYPE_LABELS[t.type] || t.type, Number(t.amount || 0),
          FS.WALLET_LABELS[t.account_type] || t.account_type, t.period || '',
          t.is_advance === 'yes' ? 'হ্যাঁ' : 'না', t.collected_by || '', t.note || ''
        ]);
      });

      var memberRows = [['সদস্য নং', 'নাম', 'মোবাইল', 'এলাকা', 'শেয়ার', 'রোল', 'স্ট্যাটাস', 'বর্তমান সঞ্চয়']];
      (state.members || []).forEach(function(m) {
        memberRows.push([
          m.member_no, m.name, m.phone, m.area || '', Number(m.shares || 1),
          FS.ROLE_LABELS[m.role] || m.role, m.status, Number(calc.memberSavings[m.member_id] || 0)
        ]);
      });

      var loanRows = [['ঋণ নং', 'সদস্য', 'আসল', 'মুনাফা %', 'কিস্তি সংখ্যা', 'পরিশোধিত', 'স্ট্যাটাস']];
      (state.loans || []).forEach(function(ln) {
        loanRows.push([ln.loan_id, memMap[ln.member_id] || ln.member_id, Number(ln.principal || 0), Number(ln.profit_rate || 0), Number(ln.emi_count || 0), Number(ln.paid_amount || 0), ln.status]);
      });

      var walletRows = [['ওয়ালেট মাধ্যম', 'বর্তমান ব্যালেন্স']];
      ['cash', 'bkash', 'nagad', 'bank'].forEach(function(k) {
        walletRows.push([FS.WALLET_LABELS[k], Number(calc.wallets[k] || 0)]);
      });
      walletRows.push(['মোট নগদ তহবিল', Number(calc.liquidTotal || 0)]);
      walletRows.push(['মোট তহবিল (বকেয়া ঋণসহ)', Number(calc.totalFund || 0)]);

      FSExcel.exportWorkbook('Somity_Report_' + FS.curPeriod() + '.xls', [
        { name: 'Ledger', rows: ledgerRows },
        { name: 'Members', rows: memberRows },
        { name: 'Loans', rows: loanRows },
        { name: 'Wallets', rows: walletRows }
      ]);
      FS.UI.toast('৪-শিট Excel রিপোর্ট ডাউনলোড হয়েছে ✓');
    },

    exportCsvRows: function(filename, rows) {
      var csv = '\uFEFF' + (rows || []).map(function(r) {
        return r.map(function(cell) {
          var s = String(cell === null || cell === undefined ? '' : cell).replace(/"/g, '""');
          return '"' + s + '"';
        }).join(',');
      }).join('\n');
      if (global.FriendsBridge && typeof global.FriendsBridge.saveTextFile === 'function') {
        global.FriendsBridge.saveTextFile(filename, csv, 'text/csv');
      } else {
        var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = filename; a.click();
      }
      FS.UI.toast('CSV রিপোর্ট ডাউনলোড হয়েছে ✓');
    },

    exportAuditCsv: function(state) {
      var rows = [['সময়', 'কাজ', 'অ্যাক্টর', 'টার্গেট', 'বিবরণ']];
      (state.audit || []).slice().reverse().forEach(function(a) {
        rows.push([FS.formatDateBn(a.created_at), a.action || '', a.actor_name || '', a.target_id || '', a.detail_json || '']);
      });
      FS.Reports.exportCsvRows('Audit_Log_' + FS.curPeriod() + '.csv', rows);
    },

    openReportCenterModal: function(state) {
      var activeMems = (state.members || []).filter(function(m) { return m.status === 'active'; });
      var curYr = String(new Date().getFullYear());
      var repKinds = [
        ['summary', '১. আর্থিক সারাংশ'],
        ['arrears', '২. চলতি মাস পর্যন্ত বকেয়া তালিকা'],
        ['members', '৩. সদস্য তালিকা ও জমা'],
        ['dividend', '৪. মূলধন ও লভ্যাংশ বণ্টন'],
        ['capital', '৫. মূলধন ও বিনিয়োগ রিপোর্ট'],
        ['deposits', '৬. সকল জমার তালিকা'],
        ['bank', '৭. ব্যাংক ও FDR রিপোর্ট'],
        ['loans', '৮. ঋণ ও হাওলাত (পাওনা/দেনা)'],
        ['cashflow', '৯. আয়-ব্যয় বিবরণী'],
        ['sales', '১০. সম্পদ বিক্রয় ও FDR ভাঙানো']
      ];

      function buildReportData(kind) {
        var c = FS.LedgerCalc.compute(state);
        var memMap = {};
        (state.members || []).forEach(function(m) { memMap[m.member_id] = m; });
        var title = (repKinds.find(function(x) { return x[0] === kind; }) || ['', 'রিপোর্ট'])[1];
        var rows = [];
        var waLines = ['*' + (state.settings.name || 'সমিতি') + ' — ' + title + '*'];

        if (kind === 'summary') {
          rows = [['বিবরণ', 'টাকা (৳)'], ['মোট তহবিল', c.totalFund], ['মোট নগদ (৪ ওয়ালেট)', c.liquidTotal], ['বিনিয়োগকৃত মূলধন', c.assetNetInvested], ['ঋণ পাওনা', c.totalLoansReceivable], ['ঋণ দেনা', c.totalLoansPayable], ['নিট বণ্টনযোগ্য লাভ', c.netProfit]];
          rows.slice(1).forEach(function(r) { waLines.push(r[0] + ': ' + FS.taka(r[1])); });
        } else if (kind === 'arrears') {
          rows = [['ক্রমিক', 'সদস্য', 'প্রদেয়', 'পরিশোধ', 'বকেয়া']];
          c.defaulters.forEach(function(d, i) {
            rows.push([i + 1, d.member.name, d.required, d.paid, d.due]);
            waLines.push(FS.toBn(i + 1) + '. ' + d.member.name + ' — বকেয়া ' + FS.taka(d.due));
          });
        } else if (kind === 'members') {
          rows = [['নং', 'নাম', 'মোবাইল', 'রোল', 'মূল জমা', 'লভ্যাংশ', 'মোট']];
          activeMems.forEach(function(m) {
            var pr = Math.round(c.memberPrincipal[m.member_id] || 0);
            var dv = Math.round(c.memberDividend[m.member_id] || 0);
            rows.push([FS.padMemberNo(m.member_no), m.name, m.phone, m.role, pr, dv, pr + dv]);
          });
          waLines.push('সক্রিয় সদস্য: ' + FS.toBn(activeMems.length) + ' জন • মোট মূল জমা: ' + FS.taka(c.totalSavings));
        } else if (kind === 'dividend') {
          rows = [['সদস্য', 'মূল জমা', 'শেয়ার', 'অর্জিত লভ্যাংশ', 'মোট']];
          activeMems.forEach(function(m) {
            var pr = Math.round(c.memberPrincipal[m.member_id] || 0);
            var dv = Math.round(c.memberDividend[m.member_id] || 0);
            rows.push([m.name, pr, m.shares || 1, dv, pr + dv]);
          });
          waLines.push('বণ্টনযোগ্য নিট লাভ: ' + FS.taka(c.netProfit));
        } else if (kind === 'capital') {
          var bMapC = FS.BankInvest ? FS.BankInvest.computeBankBalances(state) : {};
          rows = [['খাত / ধরন', 'বিবরণ', 'অবস্থা', 'মূলধন / পরিশোধ (৳)', 'বাকি / বাজারমূল্য (৳)', 'লাভ / ক্ষতি (৳)']];
          rows.push(['হাতে নগদ', 'সমিতির হাতে নগদ ওয়ালেট', 'সক্রিয়', Math.round(c.wallets.cash), 0, 0]);
          if (c.wallets.bkash + c.wallets.nagad > 0) {
            rows.push(['মোবাইল ব্যাংকিং', 'বিকাশ + নগদ অ্যাপ', 'সক্রিয়', Math.round(c.wallets.bkash + c.wallets.nagad), 0, 0]);
          }
          var bListC = (state.bank_accounts || []).filter(function(b) { return b.status !== 'closed'; });
          if (bListC.length) {
            bListC.forEach(function(b) {
              rows.push(['ব্যাংক ব্যালেন্স', b.bank_name + (b.acct_last4 ? (' (..' + b.acct_last4 + ')') : ''), 'সক্রিয়', Math.round(bMapC[b.bank_id] || 0), 0, 0]);
            });
          } else {
            rows.push(['ব্যাংক ওয়ালেট', 'সমিতির ব্যাংক ব্যালেন্স', 'সক্রিয়', Math.round(c.wallets.bank), 0, 0]);
          }
          (state.assets || []).forEach(function(a) {
            var paidA = Math.round(Number(a.paid_amount !== undefined && a.paid_amount !== '' ? a.paid_amount : (a.principal || 0)));
            var remOrMkt = a.kind === 'land' ? Math.max(0, Math.round(Number(a.principal || 0) - paidA)) : Math.round(Number(a.market_value || 0));
            var kLbl = a.kind === 'bank_fdr' ? 'সক্রিয় FDR' : (a.kind === 'land' ? 'জমি' : 'সাধারণ বিনিয়োগ');
            rows.push([kLbl, a.title + (a.sector ? (' (' + a.sector + ')') : ''), a.status === 'active' ? 'সক্রিয়' : a.status, paidA, remOrMkt, Math.round(Number(a.actual_profit || 0))]);
          });
          rows.push(['ঋণ পাওনা', 'সদস্য/বহিরাগত চলমান ঋণ (' + FS.toBn(c.activeLoansCount) + 'টি)', 'চলমান', c.totalLoansReceivable, 0, 0]);
          rows.push(['সর্বমোট সম্পদ', 'নগদ + ব্যাংক + বিনিয়োগ + ঋণ পাওনা', 'হালনাগাদ', c.totalFund, 0, c.netProfit]);
          waLines.push('হাতে নগদ: ' + FS.taka(c.wallets.cash) + ' • ব্যাংক: ' + FS.taka(c.wallets.bank));
          waLines.push('মোট বিনিয়োগ: ' + FS.taka(c.assetNetInvested) + ' • ঋণ পাওনা: ' + FS.taka(c.totalLoansReceivable));
          waLines.push('সর্বমোট সম্পদ: ' + FS.taka(c.totalFund) + ' • নিট লাভ: ' + FS.taka(c.netProfit));
        } else if (kind === 'deposits') {
          rows = [['রসিদ', 'তারিখ', 'সদস্য', 'ধরন', 'টাকা', 'মাধ্যম', 'পিরিয়ড']];
          (state.ledger || []).forEach(function(t) {
            if (String(t.is_voided) === 'yes') return;
            if (['installment', 'deposit', 'onetime_capital'].indexOf(t.type) !== -1) {
              rows.push([t.tx_id, FS.formatDateBn(t.created_at), memMap[t.member_id] ? memMap[t.member_id].name : 'অফিস', FS.TX_TYPE_LABELS[t.type] || t.type, t.amount, t.account_type, t.period]);
            }
          });
          waLines.push('মোট জমা রেকর্ড: ' + FS.toBn(rows.length - 1) + 'টি');
        } else if (kind === 'bank') {
          var bMap = FS.BankInvest ? FS.BankInvest.computeBankBalances(state) : {};
          rows = [['ব্যাংক', 'শাখা', 'A/C', 'প্রারম্ভিক', 'বর্তমান ব্যালেন্স']];
          (state.bank_accounts || []).forEach(function(b) {
            rows.push([b.bank_name, b.branch || '', b.acct_last4 || '', b.opening_balance || 0, bMap[b.bank_id] || 0]);
            waLines.push(b.bank_name + ': ' + FS.taka(bMap[b.bank_id] || 0));
          });
        } else if (kind === 'loans') {
          rows = [['আইডি', 'দিক', 'নাম', 'আসল', 'হার %', 'পরিশোধ', 'স্ট্যাটাস']];
          (state.loans || []).forEach(function(ln) {
            var lm = {}; try { lm = JSON.parse(ln.meta_json || '{}'); } catch (e) {}
            rows.push([ln.loan_id, lm.direction === 'taken' ? 'দেনা' : 'পাওনা', memMap[ln.member_id] ? memMap[ln.member_id].name : (lm.party_name || '-'), ln.principal, ln.profit_rate, ln.paid_amount, ln.status]);
          });
          waLines.push('মোট পাওনা: ' + FS.taka(c.totalLoansReceivable) + ' • দেনা: ' + FS.taka(c.totalLoansPayable));
        } else if (kind === 'cashflow') {
          rows = [['তারিখ', 'ধরন', 'টাকা', 'মাধ্যম', 'নোট']];
          (state.ledger || []).forEach(function(t) {
            if (String(t.is_voided) === 'yes') return;
            if (['office_income', 'office_expense', 'fine', 'invest_profit', 'invest_loss', 'welfare_in', 'welfare_out', 'dividend_cash'].indexOf(t.type) !== -1) {
              rows.push([FS.formatDateBn(t.created_at), FS.TX_TYPE_LABELS[t.type] || t.type, t.amount, t.account_type, t.note || '']);
            }
          });
          waLines.push('মোট আয়/লাভ: ' + FS.taka(c.totalOfficeIn + c.totalInvestProfit + c.totalFines) + ' • খরচ/ক্ষতি: ' + FS.taka(c.totalOfficeOut + c.totalInvestLoss));
        } else {
          rows = [['তারিখ', 'সম্পদ', 'মূলধন', 'প্রাপ্ত টাকা', 'লাভ/ক্ষতি']];
          (state.assets || []).forEach(function(a) {
            var m = {}; try { m = JSON.parse(a.meta_json || '{}'); } catch (e) {}
            (m.sales || []).forEach(function(s) {
              rows.push([s.date, a.title, s.sold_principal, s.proceeds, s.profit_loss]);
            });
          });
          waLines.push('সম্পদ বিক্রয়/ভাঙানো এন্ট্রি: ' + FS.toBn(rows.length - 1) + 'টি');
        }
        return { title: title, rows: rows, waText: waLines.join('\n') };
      }

      FS.UI.openModal('১০-ধরনের পূর্ণাঙ্গ রিপোর্ট কেন্দ্র',
        '<label class="field-lbl">রিপোর্ট নির্বাচন করুন</label>' +
        '<select id="rc-kind" class="neo-select">' +
          repKinds.map(function(k) { return '<option value="' + k[0] + '">' + k[1] + '</option>'; }).join('') +
        '</select>' +
        '<div id="rc-preview" class="tbl-wrap" style="max-height:210px;overflow:auto;margin-top:10px;"></div>' +
        '<div class="grid-2" style="margin-top:10px;">' +
          '<button id="btn-rc-csv" class="btn btn-sm btn-green">Excel (CSV)</button>' +
          '<button id="btn-rc-wa" class="btn btn-sm btn-blue">WhatsApp সারাংশ</button>' +
        '</div>' +
        '<div class="grid-2" style="margin-top:8px;">' +
          '<button id="btn-rc-pdf" class="btn btn-sm btn-coral">রিপোর্ট প্রিন্ট / PDF</button>' +
          '<button id="btn-rc-xls" class="btn btn-sm btn-gold">৪-শিট Excel (.xls)</button>' +
        '</div>' +
        '<div class="grid-2" style="margin-top:6px;">' +
          '<button id="btn-rc-agm-book" class="btn btn-sm btn-blue">AGM রিপোর্ট বই (PDF)</button>' +
          '<button id="btn-rc-verify" class="btn btn-sm">রসিদ যাচাই</button>' +
        '</div>' +
        '<button id="btn-rc-aud" class="btn btn-sm" style="width:100%;margin-top:6px;">অডিট লগ CSV ডাউনলোড</button>' +
        '<hr style="border:none;border-top:1px solid rgba(148,163,184,0.25);margin:14px 0;" />' +
        '<div style="font-weight:700;margin-bottom:4px;">সদস্যভিত্তিক ১২-মাসের বার্ষিক স্টেটমেন্ট</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">সদস্য</label><select id="ms-mem" class="neo-select">' +
            activeMems.map(function(m) { return '<option value="' + FS.esc(m.member_id) + '">' + FS.esc(m.name) + ' (#' + FS.padMemberNo(m.member_no) + ')</option>'; }).join('') +
          '</select></div>' +
          '<div><label class="field-lbl">বছর</label><input id="ms-yr" type="number" class="neo-input" value="' + curYr + '" /></div>' +
        '</div>' +
        '<div class="grid-2" style="margin-top:10px;">' +
          '<button id="btn-ms-pdf" class="btn btn-sm btn-blue">১২-মাস PDF / প্রিন্ট</button>' +
          '<button id="btn-ms-wa" class="btn btn-sm btn-green">১২-মাস WhatsApp</button>' +
        '</div>' +
        '<button id="btn-ms-csv" class="btn btn-sm btn-coral" style="width:100%;margin-top:6px;">১২-মাস Excel (CSV) ডাউনলোড</button>',
        function() {
          function drawPrev() {
            var d = buildReportData(document.getElementById('rc-kind').value);
            var hdr = d.rows[0] || [];
            var body = d.rows.slice(1, 16);
            document.getElementById('rc-preview').innerHTML = '<table class="neo-table">' +
              '<thead><tr>' + hdr.map(function(h) { return '<th>' + FS.esc(h) + '</th>'; }).join('') + '</tr></thead>' +
              '<tbody>' + (body.length ? body.map(function(r) {
                return '<tr>' + r.map(function(c) { return '<td>' + FS.esc(c) + '</td>'; }).join('') + '</tr>';
              }).join('') : '<tr><td colspan="' + Math.max(1, hdr.length) + '" class="muted-center">কোনো ডেটা নেই</td></tr>') + '</tbody>' +
            '</table>';
          }
          document.getElementById('rc-kind').onchange = drawPrev;
          drawPrev();

          document.getElementById('btn-rc-csv').onclick = function() {
            var k = document.getElementById('rc-kind').value;
            var d = buildReportData(k);
            FS.Reports.exportCsvRows('Report_' + k + '_' + FS.curPeriod() + '.csv', d.rows);
          };
          document.getElementById('btn-rc-wa').onclick = function() {
            var d = buildReportData(document.getElementById('rc-kind').value);
            FS.UI.sendFreeWhatsApp('', d.waText);
          };
          document.getElementById('btn-rc-pdf').onclick = function() {
            var d = buildReportData(document.getElementById('rc-kind').value);
            var hdr = d.rows[0] || [];
            var body = d.rows.slice(1);
            FS.UI.openModal(d.title + ' — প্রিন্ট প্রিভিউ',
              '<div class="neo-inset" style="margin-bottom:8px;"><strong>' + FS.esc(state.settings.name || 'সমিতি') + '</strong> • তারিখ: ' + FS.formatDateBn(Date.now()) + '</div>' +
              '<div class="tbl-wrap"><table class="neo-table"><thead><tr>' + hdr.map(function(h) { return '<th>' + FS.esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
                body.map(function(r) { return '<tr>' + r.map(function(c) { return '<td>' + FS.esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') +
              '</tbody></table></div>' +
              '<button id="btn-rc-do-print" class="btn btn-coral no-print" style="width:100%;margin-top:12px;">প্রিন্ট / PDF সেভ করুন</button>',
              function() {
                document.getElementById('btn-rc-do-print').onclick = function() { FS.Reports.printStatementPdf(state); };
              }
            );
          };
          document.getElementById('btn-rc-xls').onclick = function() { FS.Reports.exportExcel(state); };
          document.getElementById('btn-rc-agm-book').onclick = function() { FS.Reports.openAgmReportBookModal(state); };
          document.getElementById('btn-rc-verify').onclick = function() { if (FS._DayTools) FS._DayTools.openReceiptVerifierModal(state); };
          document.getElementById('btn-rc-aud').onclick = function() { FS.Reports.exportAuditCsv(state); };

          function buildAnnualMemberRows() {
            var mid = document.getElementById('ms-mem').value;
            var yr = String(document.getElementById('ms-yr').value || curYr).slice(0, 4);
            var mem = activeMems.find(function(x) { return x.member_id === mid; });
            var months = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
            var rows = [['মাস', 'পিরিয়ড', 'জমা টাকা (৳)']];
            var sum = 0;
            for (var i = 0; i < 12; i++) {
              var per = yr + '-' + String(i + 1).padStart(2, '0');
              var mAmt = (state.ledger || []).reduce(function(acc, t) {
                if (String(t.is_voided) === 'yes' || t.member_id !== mid) return acc;
                if (['installment', 'deposit', 'onetime_capital'].indexOf(t.type) !== -1 && FS.normalizePeriod(t.period) === per) {
                  return acc + Number(t.amount || 0);
                }
                return acc;
              }, 0);
              sum += mAmt;
              rows.push([months[i], per, mAmt]);
            }
            rows.push(['মোট (' + yr + ')', '', sum]);
            return { mem: mem, yr: yr, rows: rows, sum: sum };
          }

          document.getElementById('btn-ms-pdf').onclick = function() {
            var d = buildAnnualMemberRows();
            if (!d.mem) return;
            var cNow = FS.LedgerCalc.compute(state);
            var prin = Math.round(cNow.memberPrincipal[d.mem.member_id] || 0);
            var divE = Math.round(cNow.memberDividend[d.mem.member_id] || 0);
            var ms = FS.SmartPay ? FS.SmartPay.computeMemberStatus(state, d.mem) : null;
            FS.UI.openModal('বার্ষিক স্টেটমেন্ট (' + FS.toBn(d.yr) + ') — ' + d.mem.name,
              '<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
                '<div><strong>' + FS.esc(state.settings.name || 'সমিতি') + '</strong></div>' +
                '<div class="muted">সদস্য: ' + FS.esc(d.mem.name) + ' (#' + FS.padMemberNo(d.mem.member_no) + ') • মোবাইল: ' + FS.toBn(d.mem.phone) + '</div>' +
                '<div class="row-between" style="margin-top:6px;"><span>সর্বমোট মূল জমা: <strong>' + FS.taka(prin) + '</strong></span><span>শেয়ার: <strong>' + FS.toBn(ms ? ms.effectiveShares : (d.mem.shares || 1)) + '</strong></span></div>' +
                '<div class="row-between" style="margin-top:3px;"><span>অর্জিত লভ্যাংশ: <strong style="color:var(--accent-green);">' + FS.taka(divE) + '</strong></span><span>সর্বমোট পাওনা: <strong style="color:var(--accent-blue);">' + FS.taka(prin + divE) + '</strong></span></div>' +
              '</div>' +
              '<div class="tbl-wrap"><table class="neo-table"><thead><tr><th>মাস</th><th>পিরিয়ড</th><th>জমা (৳)</th></tr></thead><tbody>' +
                d.rows.slice(1).map(function(r) {
                  return '<tr><td><strong>' + FS.esc(r[0]) + '</strong></td><td>' + FS.toBn(r[1] || '-') + '</td><td><strong>' + FS.taka(r[2]) + '</strong></td></tr>';
                }).join('') +
              '</tbody></table></div>' +
              '<button id="btn-ms-do-print" class="btn btn-coral no-print" style="width:100%;margin-top:12px;">স্টেটমেন্ট প্রিন্ট / PDF সেভ করুন</button>',
              function() {
                document.getElementById('btn-ms-do-print').onclick = function() { FS.Reports.printStatementPdf(state); };
              }
            );
          };
          document.getElementById('btn-ms-csv').onclick = function() {
            var d = buildAnnualMemberRows();
            if (!d.mem) return;
            FS.Reports.exportCsvRows('Member_' + FS.padMemberNo(d.mem.member_no) + '_' + d.yr + '.csv', d.rows);
          };
          document.getElementById('btn-ms-wa').onclick = function() {
            var d = buildAnnualMemberRows();
            if (!d.mem) return;
            var txt = '*' + (state.settings.name || 'সমিতি') + ' — বার্ষিক স্টেটমেন্ট (' + FS.toBn(d.yr) + ')*\nসদস্য: ' + d.mem.name + ' (#' + FS.padMemberNo(d.mem.member_no) + ')\n' +
              d.rows.slice(1, 13).map(function(r) { return r[0] + ': ' + FS.taka(r[2]); }).join(' | ') +
              '\nমোট বার্ষিক জমা: ' + FS.taka(d.sum);
            FS.UI.sendFreeWhatsApp(d.mem.phone, txt);
          };
        }
      );
    },

    printStatementPdf: function(state) {
      if (global.FriendsBridge && typeof global.FriendsBridge.printWebView === 'function') {
        global.FriendsBridge.printWebView((state.settings.name || 'Somity') + '_Statement_' + FS.curPeriod());
      } else {
        window.print();
      }
    },

    renderBackupPanel: async function(slot, state) {
      var session = FS.Auth.getSession();
      var uid = session && session.user ? session.user.user_id : '';
      var somityId = FS.App.activeSomityId;
      var isOwner = state.role === 'owner';
      var isSuper = FS.Auth && FS.Auth.isAppAdmin();

      if (!isOwner && !isSuper) {
        slot.innerHTML = '<div class="neo-card muted-center">সমিতির ব্যাকআপ ও রিস্টোর শুধু সমিতি অ্যাডমিন (Owner) এবং অ্যাপ অ্যাডমিন পরিচালনা করতে পারবেন।</div>';
        return;
      }

      var pending = FS.Sync ? FS.Sync.getPendingCount(uid, somityId) : 0;

      slot.innerHTML =
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:8px;">' +
            '<div><h3 style="margin:0;">অফলাইন সিঙ্ক ও স্ট্যাটাস</h3>' +
            '<div class="muted">' + (pending > 0 ? FS.toBn(pending) + 'টি এন্ট্রি ক্লাউডে পাঠানোর অপেক্ষায়' : 'সব ডেটা ক্লাউডের সাথে সিঙ্ক আছে ✓') + '</div></div>' +
            '<span class="badge ' + (pending > 0 ? 'badge-coral' : 'badge-green') + '">' + (pending > 0 ? 'পেন্ডিং' : 'সিঙ্কড ✓') + '</span>' +
          '</div>' +
          '<div class="grid-2">' +
            '<button id="btn-bk-flush" class="btn btn-blue">' + FSIcons.svg('sync', 15) + ' এখনই সিঙ্ক</button>' +
            '<button id="btn-bk-bat" class="btn btn-sm">' + FSIcons.svg('bell', 15) + ' ব্যাটারি সুরক্ষা</button>' +
          '</div>' +
        '</div>' +
        '<div class="neo-card">' +
          '<h3 style="margin:0 0 6px;">৮-স্লট স্মার্ট ড্রাইভ ব্যাকআপ সিস্টেম</h3>' +
          '<div class="neo-inset" style="margin-bottom:10px;font-size:12px;">' +
            '<div>• <strong>গত মাস:</strong> ১টি স্থায়ী মাসিক ব্যাকআপ</div>' +
            '<div style="margin-top:3px;">• <strong>চলতি মাস:</strong> ৭, ১৫ ও ২১ তারিখের ৩টি ব্যাকআপ</div>' +
            '<div style="margin-top:3px;">• <strong>আজকের দিন:</strong> ৬ ঘণ্টা পরপর ৪টি রোলিং ব্যাকআপ (০০:০০, ০৬:০০, ১২:০০, ১৮:০০)</div>' +
            '<div class="muted" style="margin-top:5px;">নিরাপত্তা: কোনো ব্যাকআপ রিস্টোর করতে হলে নিচের তালিকা থেকে আবেদন করুন — অ্যাপ অ্যাডমিন অনুমোদন দিলেই সেফটি কপি রেখে রিস্টোর সম্পন্ন হবে।</div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<button id="btn-bk-cloud" class="btn btn-coral">' + FSIcons.svg('upload', 15) + ' এখনই স্মার্ট ব্যাকআপ</button>' +
            '<button id="btn-bk-json" class="btn btn-gold">' + FSIcons.svg('download', 15) + ' ফোনে JSON সেভ</button>' +
          '</div>' +
          '<button id="btn-bk-mydrive" class="btn btn-green" style="width:100%;margin-top:8px;">' + FSIcons.svg('upload', 15) + ' Save to My Google Drive (এনক্রিপ্টেড .fsbak)</button>' +
          (isSuper
            ? '<label class="field-lbl" style="margin-top:14px;">ডাইরেক্ট .fsbak বা .json রিস্টোর (Super Admin Only)</label>' +
              '<input id="inp-bk-restore" type="file" accept=".json,.fsbak,application/json,text/plain" class="neo-input" />'
            : '') +
        '</div>' +
        '<div class="neo-card" style="border:1.5px solid rgba(245,158,11,0.35);">' +
          '<h3 style="margin:0 0 6px;">রিস্টোর আবেদনের অবস্থা</h3>' +
          '<div id="rst-req-status-slot" class="muted">স্ট্যাটাস লোড হচ্ছে...</div>' +
        '</div>' +
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:8px;">' +
            '<h3 style="margin:0;">সংরক্ষিত ৮-স্লট ব্যাকআপ তালিকা</h3>' +
            '<span class="badge badge-blue">' + (FS.Api.isCloudMode() ? 'Google Drive' : 'লোকাল ভল্ট') + '</span>' +
          '</div>' +
          '<div id="bk-list-slot" class="muted">লোড হচ্ছে...</div>' +
        '</div>' +
        '<div class="neo-card" style="border:1.5px solid rgba(59,130,246,0.28);">' +
          '<div class="row-between" style="margin-bottom:6px;">' +
            '<div><h3 style="margin:0;">স্ট্যান্ডঅ্যালোন Google Sheet ও Excel হ্যান্ডওভার</h3>' +
            '<div class="muted">৫টি বাংলা সারসংক্ষেপ + প্রতিটি সদস্যের আলাদা খতিয়ান পেজসহ সম্পূর্ণ স্বাধীন শিট</div></div>' +
            '<button id="btn-sheet-rebuild" class="btn btn-sm btn-blue">শিট রি-বিল্ড</button>' +
          '</div>' +
          '<div id="ho-status-slot" class="muted" style="margin-top:8px;">স্ট্যাটাস লোড হচ্ছে...</div>' +
        '</div>';

      document.getElementById('btn-bk-flush').onclick = async function() {
        FS.UI.toast('ডেল্টা সিঙ্ক চলছে...');
        await FS.App.refreshActive(true);
      };
      document.getElementById('btn-bk-bat').onclick = function() {
        if (global.FriendsBridge && typeof global.FriendsBridge.requestIgnoreBatteryOpt === 'function') {
          global.FriendsBridge.requestIgnoreBatteryOpt();
        } else {
          FS.UI.toast('Android APK-তে এটি Battery Unrestricted সেটিং খুলবে');
        }
      };

      document.getElementById('btn-bk-cloud').onclick = async function() {
        var btn = document.getElementById('btn-bk-cloud');
        btn.disabled = true; btn.textContent = 'ব্যাকআপ হচ্ছে...';
        var r = await FS.Api.call('backup_create', { somity_id: somityId });
        btn.disabled = false;
        FS.UI.toast(r.ok ? (r.message || ('ব্যাকআপ সেভ হয়েছে: ' + r.file_name)) : (r.error || 'ব্যাকআপ ব্যর্থ'));
        FS.Reports.renderBackupPanel(slot, state);
      };

      document.getElementById('btn-bk-json').onclick = function() {
        var exportPayload = Object.assign({ somity_id: somityId, exported_at: Date.now(), version: FS.APP_VERSION }, state);
        var json = JSON.stringify(exportPayload, null, 2);
        var fname = 'friends_somity_' + somityId + '_' + FS.curPeriod() + '.json';
        if (global.FriendsBridge && typeof global.FriendsBridge.saveTextFile === 'function') {
          global.FriendsBridge.saveTextFile(fname, json, 'application/json');
        } else {
          var blob = new Blob([json], { type: 'application/json' });
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob); a.download = fname; a.click();
          setTimeout(function() { URL.revokeObjectURL(a.href); }, 1500);
        }
        FS.UI.toast('JSON ব্যাকআপ সেভ হয়েছে ✓');
      };

      document.getElementById('btn-bk-mydrive').onclick = function() {
        FS.UI.openModal('Save to My Google Drive (.fsbak)',
          '<div class="neo-inset muted" style="margin-bottom:10px;">একটি গোপন ব্যাকআপ পাসওয়ার্ড দিন (কমপক্ষে ৪ অক্ষর)। ফাইলটি এনক্রিপ্ট হয়ে আপনার নিজের Gmail ড্রাইভে সেভ হবে।</div>' +
          '<label class="field-lbl">ব্যাকআপ পাসওয়ার্ড *</label>' +
          '<input id="fsbak-pass" type="password" class="neo-input" placeholder="কমপক্ষে ৪ অক্ষর" />' +
          '<button id="btn-fsbak-go" class="btn btn-green" style="width:100%;margin-top:14px;">এনক্রিপ্ট ও Save to Drive করুন</button>',
          function() {
            document.getElementById('btn-fsbak-go').onclick = async function() {
              var pw = document.getElementById('fsbak-pass').value.trim();
              if (pw.length < 4) return FS.UI.toast('কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন');
              var payload = Object.assign({ somity_id: somityId, exported_at: Date.now(), version: FS.APP_VERSION }, state);
              var encText = await encryptFsBak(JSON.stringify(payload), pw);
              var fname = 'FriendsSomity_' + somityId + '_' + FS.curPeriod() + '.fsbak';
              if (global.FriendsBridge && typeof global.FriendsBridge.saveTextFile === 'function') {
                global.FriendsBridge.saveTextFile(fname, encText, 'application/octet-stream');
              } else {
                var blob = new Blob([encText], { type: 'text/plain' });
                var a = document.createElement('a');
                a.href = URL.createObjectURL(blob); a.download = fname; a.click();
              }
              FS.UI.closeModal();
              FS.UI.toast('এনক্রিপ্টেড .fsbak প্রস্তুত — Save to Drive দিন ✓');
            };
          }
        );
      };

      var inp = document.getElementById('inp-bk-restore');
      if (inp && isSuper) {
        inp.onchange = function(e) {
          var f = e.target.files && e.target.files[0];
          if (!f) return;
          var rd = new FileReader();
          rd.onload = async function(ev) {
            try {
              var parsed = JSON.parse(ev.target.result);
              if (parsed && parsed.format === 'FSBAK_V1') {
                FS.UI.openModal('এনক্রিপ্টেড .fsbak আনলক করুন',
                  '<label class="field-lbl">ব্যাকআপ পাসওয়ার্ড দিন</label>' +
                  '<input id="fsbak-dec-pw" type="password" class="neo-input" placeholder="পাসওয়ার্ড" />' +
                  '<button id="btn-fsbak-dec" class="btn btn-coral" style="width:100%;margin-top:12px;">আনলক ও রিস্টোর করুন</button>',
                  function() {
                    document.getElementById('btn-fsbak-dec').onclick = async function() {
                      try {
                        var plain = await decryptFsBak(parsed, document.getElementById('fsbak-dec-pw').value.trim());
                        var obj = JSON.parse(plain);
                        var res = await FS.Api.call('backup_restore', { somity_id: somityId, snapshot_json: obj });
                        FS.UI.toast(res.ok ? res.message : (res.error || 'রিস্টোর ব্যর্থ'));
                        if (res.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
                      } catch (err2) {
                        FS.UI.toast('ভুল ব্যাকআপ পাসওয়ার্ড বা ক্ষতিগ্রস্ত ফাইল');
                      }
                    };
                  }
                );
                return;
              }
              var res = await FS.Api.call('backup_restore', { somity_id: somityId, snapshot_json: parsed });
              FS.UI.toast(res.ok ? res.message : (res.error || 'রিস্টোর ব্যর্থ'));
              if (res.ok) FS.App.refreshActive(true);
            } catch (err) {
              FS.UI.toast('ভুল ব্যাকআপ ফাইল');
            }
          };
          rd.readAsText(f);
        };
      }

      document.getElementById('btn-sheet-rebuild').onclick = async function() {
        var rbBtn = document.getElementById('btn-sheet-rebuild');
        rbBtn.disabled = true; rbBtn.textContent = 'আপডেট হচ্ছে...';
        var r = await FS.Api.call('sheet_rebuild', { somity_id: somityId });
        rbBtn.disabled = false; rbBtn.textContent = 'শিট রি-বিল্ড';
        FS.UI.toast(r.ok ? r.message : (r.error || 'রি-বিল্ড ব্যর্থ'));
      };
      renderHandoverStatusBox(document.getElementById('ho-status-slot'), state, somityId, isOwner);

      var rstBox = document.getElementById('rst-req-status-slot');
      async function drawRestoreStatus() {
        var stR = await FS.Api.call('backup_restore_status', { somity_id: somityId });
        var rr = stR && stR.ok ? stR.restore_request : null;
        if (!rr) {
          rstBox.innerHTML = '<div class="muted">কোনো রিস্টোর আবেদন নেই। নিচের যেকোনো ব্যাকআপ স্লট থেকে "রিস্টোর আবেদন" চাপতে পারবেন।</div>';
          return;
        }
        var bCls = rr.status === 'approved' ? 'badge-green' : (rr.status === 'rejected' ? 'badge-coral' : 'badge-blue');
        var bTxt = rr.status === 'approved' ? 'রিস্টোর সম্পন্ন ✓' : (rr.status === 'rejected' ? 'বাতিল' : 'অ্যাপ অ্যাডমিন অনুমোদনের অপেক্ষায়');
        rstBox.innerHTML =
          '<div class="neo-inset">' +
            '<div class="row-between"><strong>' + FS.esc(rr.file_name) + '</strong><span class="badge ' + bCls + '">' + bTxt + '</span></div>' +
            '<div class="muted" style="margin-top:4px;">আবেদনের তারিখ: ' + FS.formatDateBn(rr.created_at) + (rr.reason ? ' • কারণ: ' + FS.esc(rr.reason) : '') + '</div>' +
            (rr.admin_note ? '<div class="muted" style="margin-top:3px;">অ্যাপ অ্যাডমিন নোট: ' + FS.esc(rr.admin_note) + '</div>' : '') +
          '</div>';
      }
      drawRestoreStatus();

      var listSlot = document.getElementById('bk-list-slot');
      var lr = await FS.Api.call('backup_list', { somity_id: somityId });
      if (!lr.ok || !(lr.backups || []).length) {
        listSlot.innerHTML = '<div class="muted-center">এখনো কোনো স্ন্যাপশট নেই। উপরে "এখনই স্মার্ট ব্যাকআপ" বাটনে ট্যাপ করুন।</div>';
        return;
      }
      listSlot.innerHTML = lr.backups.map(function(b) {
        var kb = b.size ? Math.max(1, Math.round(Number(b.size) / 1024)) + ' KB' : '';
        return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
          '<div>' +
            '<span class="badge badge-blue" style="margin-bottom:3px;">' + FS.esc(b.slot_label || 'স্মার্ট ব্যাকআপ') + '</span>' +
            '<div style="font-weight:700;font-size:12.5px;">' + FS.esc(b.name) + '</div>' +
            '<div class="muted">' + FS.formatDateBn(b.created_at) + (kb ? ' • ' + kb : '') + '</div>' +
          '</div>' +
          '<button class="btn btn-sm btn-gold" data-rst-req="' + FS.esc(b.file_id) + '" data-rst-name="' + FS.esc(b.name) + '">' + (isSuper ? 'রিস্টোর' : 'রিস্টোর আবেদন') + '</button>' +
        '</div>';
      }).join('');

      listSlot.querySelectorAll('[data-rst-req]').forEach(function(btn) {
        btn.onclick = function() {
          var fid = btn.getAttribute('data-rst-req');
          var fname = btn.getAttribute('data-rst-name');
          FS.UI.openModal(isSuper ? 'সরাসরি রিস্টোর (Super Admin)' : 'অ্যাপ অ্যাডমিনের কাছে রিস্টোর আবেদন',
            '<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">ব্যাকআপ ফাইল: <strong>' + FS.esc(fname) + '</strong><br/>রিস্টোর করার আগে সিস্টেম বর্তমান ডেটার একটি সেফটি কপি অটো সংরক্ষণ করবে।</div>' +
            '<label class="field-lbl">রিস্টোর করার কারণ *</label>' +
            '<input id="rr-reason" class="neo-input" placeholder="যেমন: ভুলবশত কিছু এন্ট্রি ডিলিট হয়েছে" />' +
            '<button id="btn-rr-send" class="btn btn-coral" style="width:100%;margin-top:14px;">' + (isSuper ? 'এখনই রিস্টোর করুন' : 'রিস্টোর আবেদন পাঠান') + '</button>',
            function() {
              document.getElementById('btn-rr-send').onclick = async function() {
                var rsn = document.getElementById('rr-reason').value.trim();
                var b = document.getElementById('btn-rr-send');
                b.disabled = true; b.textContent = 'প্রসেস হচ্ছে...';
                var res = await FS.Api.call('backup_restore_request', { somity_id: somityId, file_id: fid, file_name: fname, reason: rsn || 'সমিতি অ্যাডমিনের অনুরোধ' });
                b.disabled = false;
                FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
                if (res.ok) {
                  FS.UI.closeModal();
                  drawRestoreStatus();
                  if (res.status === 'approved') FS.App.refreshActive(true);
                }
              };
            }
          );
        };
      });
    }
  };

  async function renderHandoverStatusBox(box, state, somityId, isOwner) {
    if (!box) return;
    var res = await FS.Api.call('sheet_handover_status', { somity_id: somityId });
    if (!res.ok) {
      box.innerHTML = '<div class="muted">' + FS.esc(res.error || 'স্ট্যাটাস লোড ব্যর্থ') + '</div>';
      return;
    }
    var ho = res.handover;

    if (ho && ho.status === 'pending') {
      box.innerHTML =
        '<div class="neo-inset" style="border-left:4px solid #F59E0B;">' +
          '<div class="row-between">' +
            '<strong style="color:#B45309;">অ্যাপ অ্যাডমিনের অনুমোদনের অপেক্ষায় (Pending)</strong>' +
            '<span class="badge">পেন্ডিং</span>' +
          '</div>' +
          '<div class="muted" style="margin-top:4px;">আবেদনের তারিখ: ' + FS.formatDateBn(ho.created_at) + ' • নমিনি/KYC: ' + (ho.include_kyc ? 'সহ' : 'ছাড়া') + '</div>' +
          '<div class="muted" style="margin-top:4px;">অ্যাপ অ্যাডমিন (Super Admin) অনুমোদন দিলেই এখানে Google Sheet ও Excel ডাউনলোড বাটন চালু হবে।</div>' +
          '<button id="btn-ho-refresh" class="btn btn-sm" style="margin-top:8px;">স্ট্যাটাস রিফ্রেশ করুন</button>' +
        '</div>';
      document.getElementById('btn-ho-refresh').onclick = function() {
        renderHandoverStatusBox(box, state, somityId, isOwner);
      };
      return;
    }

    if (ho && ho.status === 'approved' && ho.copy_url) {
      box.innerHTML =
        '<div class="neo-inset" style="border-left:4px solid #10B981;">' +
          '<div class="row-between">' +
            '<strong style="color:#059669;">স্ট্যান্ডঅ্যালোন শিট অনুমোদিত ও প্রস্তুত ✓</strong>' +
            '<span class="badge badge-green">অনুমোদিত</span>' +
          '</div>' +
          '<div class="muted" style="margin-top:4px;">অনুমোদনের তারিখ: ' + FS.formatDateBn(ho.updated_at) + (ho.admin_note ? ' • নোট: ' + FS.esc(ho.admin_note) : '') + '</div>' +
          '<div class="grid-2" style="margin-top:10px;">' +
            '<button id="btn-ho-copy" class="btn btn-green">' + FSIcons.svg('book', 14) + ' Google Sheet কপি</button>' +
            '<button id="btn-ho-xlsx" class="btn btn-coral">' + FSIcons.svg('download', 14) + ' Excel (.xlsx) ডাউনলোড</button>' +
          '</div>' +
          (isOwner ? '<button id="btn-ho-reapply" class="btn btn-sm" style="width:100%;margin-top:8px;">নতুন আপডেটেড কপির জন্য আবার আবেদন করুন</button>' : '') +
        '</div>';

      document.getElementById('btn-ho-copy').onclick = function() {
        if (ho.copy_url.indexOf('local://') === 0) {
          FS.Reports.exportExcel(state);
          return;
        }
        if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(ho.copy_url);
        else window.open(ho.copy_url, '_blank');
      };
      document.getElementById('btn-ho-xlsx').onclick = function() {
        if (ho.xlsx_url.indexOf('local://') === 0) {
          FS.Reports.exportExcel(state);
          return;
        }
        if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(ho.xlsx_url);
        else window.open(ho.xlsx_url, '_blank');
      };
      if (document.getElementById('btn-ho-reapply')) {
        document.getElementById('btn-ho-reapply').onclick = function() { openHandoverRequestModal(box, state, somityId, isOwner); };
      }
      return;
    }

    var prevBanner = '';
    if (ho && (ho.status === 'rejected' || ho.status === 'revoked')) {
      prevBanner = '<div class="neo-inset" style="margin-bottom:8px;border-left:4px solid var(--accent);">' +
        '<strong>আগের আবেদন ' + (ho.status === 'revoked' ? 'প্রত্যাহার করা হয়েছে' : 'বাতিল হয়েছে') + '</strong>' +
        (ho.admin_note ? '<div class="muted">কারণ: ' + FS.esc(ho.admin_note) + '</div>' : '') +
      '</div>';
    }

    box.innerHTML = prevBanner +
      '<div class="neo-inset">' +
        '<div class="muted" style="margin-bottom:10px;">অ্যাপ ছাড়াই আলাদা Google Sheet বা Excel থেকে সমিতি চালাতে চাইলে হ্যান্ডওভার কপির আবেদন করুন। অ্যাপ অ্যাডমিন অনুমোদন দিলেই ডাউনলোড চালু হবে।</div>' +
        (isOwner
          ? '<button id="btn-ho-req" class="btn btn-gold" style="width:100%;">' + FSIcons.svg('upload', 15) + ' স্ট্যান্ডঅ্যালোন শিটের আবেদন করুন</button>'
          : '<div class="muted">শুধু সমিতির প্রতিষ্ঠাতা (Owner) হ্যান্ডওভার আবেদন করতে পারবেন।</div>') +
      '</div>';

    if (document.getElementById('btn-ho-req')) {
      document.getElementById('btn-ho-req').onclick = function() { openHandoverRequestModal(box, state, somityId, isOwner); };
    }
  }

  function openHandoverRequestModal(box, state, somityId, isOwner) {
    FS.UI.openModal('স্ট্যান্ডঅ্যালোন শিট হ্যান্ডওভার আবেদন',
      '<div class="neo-inset muted" style="margin-bottom:10px;">এই শিটে <strong>এক নজরে</strong>, <strong>মাসিক কিস্তি ও বকেয়া</strong>, <strong>বিনিয়োগ ও লভ্যাংশ</strong>, <strong>স্টেটমেন্ট কার্ড</strong> এবং প্রতিটি সদস্যের আলাদা খতিয়ান পেজ লাইভ ফর্মুলাসহ থাকবে (সব টেকনিক্যাল অ্যাপ-ট্যাব বাদ দেওয়া হবে)।</div>' +
      '<label class="row-gap" style="margin:10px 0;cursor:pointer;">' +
        '<input type="checkbox" id="ho-inc-kyc" checked />' +
        '<span>সদস্য প্রোফাইল ও নমিনি শিটসহ (KYC) চাই</span>' +
      '</label>' +
      '<label class="field-lbl">আবেদনের কারণ / নোট (ঐচ্ছিক)</label>' +
      '<input id="ho-req-note" class="neo-input" placeholder="যেমন: বার্ষিক অডিট ও অফলাইন Excel ব্যবহারের জন্য" />' +
      '<button id="btn-ho-submit" class="btn btn-coral" style="width:100%;margin-top:14px;">আবেদন পাঠান</button>',
      function() {
        document.getElementById('btn-ho-submit').onclick = async function() {
          var btn = document.getElementById('btn-ho-submit');
          btn.disabled = true; btn.textContent = 'পাঠানো হচ্ছে...';
          var r = await FS.Api.call('sheet_handover_request', {
            somity_id: somityId,
            include_kyc: document.getElementById('ho-inc-kyc').checked,
            note: document.getElementById('ho-req-note').value.trim()
          });
          btn.disabled = false;
          FS.UI.toast(r.ok ? r.message : (r.error || 'আবেদন ব্যর্থ'));
          if (r.ok) {
            FS.UI.closeModal();
            renderHandoverStatusBox(box, state, somityId, isOwner);
          }
        };
      }
    );
  }
  async function encryptFsBak(plainStr, password) {
    if (global.crypto && crypto.subtle) {
      var enc = new TextEncoder();
      var salt = crypto.getRandomValues(new Uint8Array(16));
      var iv = crypto.getRandomValues(new Uint8Array(12));
      var baseKey = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
      var key = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: salt, iterations: 60000, hash: 'SHA-256' },
        baseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt']
      );
      var ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(plainStr)));
      return JSON.stringify({
        format: 'FSBAK_V1', alg: 'AES-GCM',
        salt: btoa(String.fromCharCode.apply(null, salt)),
        iv: btoa(String.fromCharCode.apply(null, iv)),
        data: btoa(Array.from(ct).map(function(b) { return String.fromCharCode(b); }).join(''))
      });
    }
    return JSON.stringify({ format: 'FSBAK_V1', alg: 'B64', data: btoa(unescape(encodeURIComponent(plainStr))) });
  }

  async function decryptFsBak(envelope, password) {
    if (envelope.alg === 'B64') {
      return decodeURIComponent(escape(atob(envelope.data)));
    }
    var enc = new TextEncoder();
    var salt = Uint8Array.from(atob(envelope.salt), function(c) { return c.charCodeAt(0); });
    var iv = Uint8Array.from(atob(envelope.iv), function(c) { return c.charCodeAt(0); });
    var data = Uint8Array.from(atob(envelope.data), function(c) { return c.charCodeAt(0); });
    var baseKey = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    var key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: 60000, hash: 'SHA-256' },
      baseKey, { name: 'AES-GCM', length: 256 }, false, ['decrypt']
    );
    var pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, data);
    return new TextDecoder().decode(pt);
  }
  function computeReceiptHash(seedStr) {
    var h = 2166136261;
    for (var i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'VRF-' + ((h >>> 0).toString(36).toUpperCase().padStart(7, '0'));
  }

  function drawOfflineQrMatrix(ctx, seedStr, x, y, size) {
    var grid = 21;
    var cell = size / grid;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x - 4, y - 4, size + 8, size + 8);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 4, y - 4, size + 8, size + 8);

    function drawFinder(fx, fy) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(x + fx * cell, y + fy * cell, 7 * cell, 7 * cell);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x + (fx + 1) * cell, y + (fy + 1) * cell, 5 * cell, 5 * cell);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(x + (fx + 2) * cell, y + (fy + 2) * cell, 3 * cell, 3 * cell);
    }
    drawFinder(0, 0);
    drawFinder(grid - 7, 0);
    drawFinder(0, grid - 7);

    // Deterministic bit stream from seed
    var stateH = 0x811c9dc5;
    for (var k = 0; k < seedStr.length; k++) {
      stateH ^= seedStr.charCodeAt(k);
      stateH = Math.imul(stateH, 16777619);
    }
    ctx.fillStyle = '#0F172A';
    for (var r = 0; r < grid; r++) {
      for (var c = 0; c < grid; c++) {
        var inFinder = (r < 8 && c < 8) || (r < 8 && c >= grid - 8) || (r >= grid - 8 && c < 8);
        if (inFinder) continue;
        stateH ^= (r * 31 + c * 17);
        stateH = Math.imul(stateH, 16777619) >>> 0;
        if ((stateH & 1) === 1) {
          ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
  }
})(window);
