(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  function loadImg(src) {
    return new Promise(function(resolve) {
      if (!src) return resolve(null);
      var img = new Image();
      img.onload = function() { resolve(img); };
      img.onerror = function() { resolve(null); };
      img.src = src;
    });
  }

  FS.Reports = {
    openReceiptModal: function(state, tx) {
      var m = (state.members || []).find(function(x) { return x.member_id === tx.member_id; }) || { name: 'সমিতি অফিস', member_no: '-', phone: '' };
      var st = state.settings || {};
      var calc = FS.LedgerCalc ? FS.LedgerCalc.compute(state) : { memberSavings: {} };
      var curBal = m.member_id ? (calc.memberSavings[m.member_id] || 0) : 0;

      FS.UI.openModal('ডিজিটাল লেনদেন রসিদ (PNG)',
        '<div style="text-align:center;"><canvas id="rcpt-canvas" class="receipt-preview-canvas" width="540" height="650"></canvas></div>' +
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
          var grad = ctx.createLinearGradient(0, 0, 540, 650);
          grad.addColorStop(0, '#F8FBFE');
          grad.addColorStop(1, '#E6EDF5');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 540, 650);

          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 4;
          ctx.strokeRect(18, 18, 504, 614);

          // Top Coral Accent Bar
          var barGrad = ctx.createLinearGradient(18, 18, 522, 18);
          barGrad.addColorStop(0, '#FF8E53');
          barGrad.addColorStop(1, '#FA5238');
          ctx.fillStyle = barGrad;
          ctx.fillRect(18, 18, 504, 12);

          // Dynamic Somity Icon / Logo
          var logoImg = await loadImg(st.icon_data_url || './icon-192.png');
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
          ctx.font = 'bold 28px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('মোট টাকা: ' + FS.taka(tx.amount), 270, 488);

          // Dynamic Official Seal & Admin Signature
          var sealImg = await loadImg(st.seal_data_url);
          if (sealImg) {
            ctx.drawImage(sealImg, 54, 526, 78, 78);
          } else {
            ctx.strokeStyle = '#94A3B8';
            ctx.beginPath(); ctx.arc(92, 565, 34, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = '#64748B'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('অফিশিয়াল', 92, 562); ctx.fillText('সিল', 92, 577);
          }

          var sigImg = await loadImg(st.signature_data_url);
          if (sigImg) {
            ctx.drawImage(sigImg, 355, 530, 128, 48);
          }
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(340, 586); ctx.lineTo(495, 586); ctx.stroke();
          ctx.fillStyle = '#475569';
          ctx.font = '13px sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText('আদায়কারী: ' + (tx.collected_by || 'এডমিন'), 495, 606);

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
      var isAdmin = isOwner || state.role === 'admin';
      var pending = FS.Sync.getPendingCount(uid, somityId);
      var lastSyncStr = state.last_sync_ts ? FS.formatDateBn(state.last_sync_ts) : 'এখনো হয়নি';

      slot.innerHTML =
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:8px;">' +
            '<div><h3 style="margin:0;">অফলাইন সিঙ্ক ও কিউ স্ট্যাটাস</h3><div class="muted">সর্বশেষ সিঙ্ক: ' + lastSyncStr + '</div></div>' +
            '<span class="badge ' + (pending > 0 ? 'badge-coral' : 'badge-green') + '">' + (pending > 0 ? FS.toBn(pending) + ' পেন্ডিং' : 'সব সিঙ্কড ✓') + '</span>' +
          '</div>' +
          '<div class="grid-2">' +
            '<button id="btn-bk-flush" class="btn btn-blue">' + FSIcons.svg('sync', 15) + ' এখনই সিঙ্ক করুন</button>' +
            '<button id="btn-bk-bat" class="btn btn-sm">' + FSIcons.svg('bell', 15) + ' ব্যাটারি সুরক্ষা</button>' +
          '</div>' +
        '</div>' +
        '<div class="neo-card">' +
          '<h3 style="margin:0 0 6px;">৭-দিন রোটেটিং অটো ব্যাকআপ ও সেফ রিস্টোর</h3>' +
          '<div class="muted" style="margin-bottom:12px;">অ্যাপ বন্ধের সময় পেন্ডিং এন্ট্রি অটো-সিঙ্ক হয় এবং প্রতিদিন সর্বশেষ ৭ দিনের JSON স্ন্যাপশট Google Drive-এ সংরক্ষিত থাকে। রিস্টোরের আগে সবসময় একটি সেফটি কপি অটো তৈরি হয়।</div>' +
          '<div class="grid-2">' +
            (isAdmin ? '<button id="btn-bk-cloud" class="btn btn-coral">' + FSIcons.svg('upload', 15) + ' ক্লাউড ব্যাকআপ</button>' : '') +
            '<button id="btn-bk-json" class="btn btn-gold">' + FSIcons.svg('download', 15) + ' ফোনে JSON সেভ</button>' +
          '</div>' +
          (isOwner
            ? '<label class="field-lbl" style="margin-top:14px;">ফোন থেকে JSON ব্যাকআপ রিস্টোর (Owner Only)</label>' +
              '<input id="inp-bk-restore" type="file" accept=".json,application/json" class="neo-input" />'
            : '') +
        '</div>' +
        '<div class="neo-card">' +
          '<div class="row-between" style="margin-bottom:8px;">' +
            '<h3 style="margin:0;">সংরক্ষিত স্ন্যাপশট তালিকা</h3>' +
            '<span class="badge badge-blue">' + (FS.Api.isCloudMode() ? 'Google Drive' : 'লোকাল ভল্ট') + '</span>' +
          '</div>' +
          '<div id="bk-list-slot" class="muted">লোড হচ্ছে...</div>' +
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

      if (document.getElementById('btn-bk-cloud')) {
        document.getElementById('btn-bk-cloud').onclick = async function() {
          var btn = document.getElementById('btn-bk-cloud');
          btn.disabled = true; btn.textContent = 'ব্যাকআপ হচ্ছে...';
          var r = await FS.Api.call('backup_create', { somity_id: somityId });
          btn.disabled = false;
          FS.UI.toast(r.ok ? 'ব্যাকআপ সেভ হয়েছে: ' + r.file_name : (r.error || 'ব্যাকআপ ব্যর্থ'));
          FS.Reports.renderBackupPanel(slot, state);
        };
      }

      document.getElementById('btn-bk-json').onclick = function() {
        var exportPayload = Object.assign({ somity_id: somityId, exported_at: Date.now(), version: FS.APP_VERSION }, state);
        var json = JSON.stringify(exportPayload, null, 2);
        var fname = 'friends_somity_' + somityId + '_' + FS.curPeriod() + '.json';
        if (global.FriendsBridge && typeof global.FriendsBridge.saveTextFile === 'function') {
          global.FriendsBridge.saveTextFile(fname, json, 'application/json');
        } else {
          var blob = new Blob([json], { type: 'application/json' });
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = fname;
          a.click();
          setTimeout(function() { URL.revokeObjectURL(a.href); }, 1500);
        }
        FS.UI.toast('JSON ব্যাকআপ সেভ হয়েছে ✓');
      };

      var inp = document.getElementById('inp-bk-restore');
      if (inp) {
        inp.onchange = function(e) {
          var f = e.target.files && e.target.files[0];
          if (!f) return;
          var rd = new FileReader();
          rd.onload = async function(ev) {
            try {
              var parsed = JSON.parse(ev.target.result);
              var res = await FS.Api.call('backup_restore', { somity_id: somityId, snapshot_json: parsed });
              FS.UI.toast(res.ok ? res.message : (res.error || 'রিস্টোর ব্যর্থ'));
              if (res.ok) FS.App.refreshActive(true);
            } catch (err) {
              FS.UI.toast('ভুল JSON ব্যাকআপ ফাইল');
            }
          };
          rd.readAsText(f);
        };
      }

      var listSlot = document.getElementById('bk-list-slot');
      if (!isAdmin) {
        listSlot.innerHTML = '<div class="muted-center">ক্লাউড স্ন্যাপশট তালিকা শুধু প্রতিষ্ঠাতা ও এডমিন দেখতে পারবেন।</div>';
        return;
      }
      var lr = await FS.Api.call('backup_list', { somity_id: somityId });
      if (!lr.ok || !(lr.backups || []).length) {
        listSlot.innerHTML = '<div class="muted-center">এখনো কোনো স্ন্যাপশট নেই। উপরে "ক্লাউড ব্যাকআপ" বাটনে ট্যাপ করে প্রথম ব্যাকআপ নিন।</div>';
        return;
      }
      listSlot.innerHTML = lr.backups.map(function(b) {
        var kb = b.size ? Math.max(1, Math.round(Number(b.size) / 1024)) + ' KB' : '';
        return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
          '<div><strong style="font-size:12.5px;">' + FS.esc(b.name) + '</strong>' +
          '<div class="muted">' + FS.formatDateBn(b.created_at) + (kb ? ' • ' + kb : '') + '</div></div>' +
          (isOwner ? '<button class="btn btn-sm btn-blue" data-rst-id="' + FS.esc(b.file_id) + '">রিস্টোর</button>' : '') +
        '</div>';
      }).join('');

      listSlot.querySelectorAll('[data-rst-id]').forEach(function(btn) {
        btn.onclick = function() {
          var fid = btn.getAttribute('data-rst-id');
          FS.UI.openModal('নিরাপদ রিস্টোর নিশ্চিত করুন',
            '<div class="neo-inset" style="margin-bottom:12px;">রিস্টোর শুরু করার আগে সিস্টেম স্বয়ংক্রিয়ভাবে বর্তমান ডেটার একটি <strong>pre_restore_safety</strong> ব্যাকআপ রেখে নেবে। আপনি কি এগোতে চান?</div>' +
            '<div class="grid-2">' +
              '<button id="rst-no" class="btn">বাতিল</button>' +
              '<button id="rst-yes" class="btn btn-coral">হ্যাঁ, রিস্টোর করুন</button>' +
            '</div>',
            function() {
              document.getElementById('rst-no').onclick = FS.UI.closeModal;
              document.getElementById('rst-yes').onclick = async function() {
                FS.UI.closeModal();
                var res = await FS.Api.call('backup_restore', { somity_id: somityId, file_id: fid });
                FS.UI.toast(res.ok ? res.message : (res.error || 'রিস্টোর ব্যর্থ'));
                if (res.ok) FS.App.refreshActive(true);
              };
            }
          );
        };
      });
    }
  };
})(window);
