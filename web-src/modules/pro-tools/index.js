(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  FS.ProTools = {
    /* ==================== 1. 5-POINT AUTO DATA VALIDATION CHECKLIST ==================== */
    runValidationChecks: function(state) {
      var members = state.members || [];
      var ledger = state.ledger || [];
      var calc = FS.LedgerCalc ? FS.LedgerCalc.compute(state) : { doubleEntryOk: true, doubleEntryDiff: 0 };

      var idSeen = {}, dupIds = 0;
      members.forEach(function(m) {
        if (idSeen[m.member_id]) dupIds++;
        idSeen[m.member_id] = true;
      });
      var badMemberRefs = ledger.filter(function(t) { return String(t.is_voided) !== 'yes' && t.member_id && !idSeen[t.member_id]; }).length;
      var nonPosAmts = ledger.filter(function(t) { return String(t.is_voided) !== 'yes' && Number(t.amount || 0) <= 0; }).length;
      var negShares = members.filter(function(m) { return Number(m.shares || 0) < 0; }).length;

      return [
        { label: '১. সকল সদস্য আইডি ইউনিক', ok: dupIds === 0, detail: dupIds === 0 ? 'ঠিক আছে ✓' : (FS.toBn(dupIds) + 'টি ডুপ্লিকেট') },
        { label: '২. লেজারের সকল সদস্য আইডি বৈধ', ok: badMemberRefs === 0, detail: badMemberRefs === 0 ? 'ঠিক আছে ✓' : (FS.toBn(badMemberRefs) + 'টি অজানা আইডি') },
        { label: '৩. সকল লেনদেনের অঙ্ক শূন্যের বেশি', ok: nonPosAmts === 0, detail: nonPosAmts === 0 ? 'ঠিক আছে ✓' : (FS.toBn(nonPosAmts) + 'টি অবৈধ অঙ্ক') },
        { label: '৪. কোনো সদস্যের শেয়ার ঋণাত্মক নয়', ok: negShares === 0, detail: negShares === 0 ? 'ঠিক আছে ✓' : (FS.toBn(negShares) + 'টি ঋণাত্মক শেয়ার') },
        { label: '৫. ডাবল-এন্ট্রি ব্যালেন্স রিকনসিলিয়েশন', ok: !!calc.doubleEntryOk, detail: calc.doubleEntryOk ? '১০০% মিল ✓' : ('অমিল: ' + FS.taka(calc.doubleEntryDiff)) }
      ];
    },

    /* ==================== 2. UNIVERSAL SAFE ENTRY EDITOR (WITH NEGATIVE CASH GUARD) ==================== */
    openUniversalEditorModal: function(state) {
      var isAdmin = ['owner', 'admin'].indexOf(state.role) !== -1;
      if (!isAdmin) return FS.UI.toast('শুধু Owner/Admin এন্ট্রি সংশোধন করতে পারবেন');

      var memMap = {};
      (state.members || []).forEach(function(m) { memMap[m.member_id] = m.name; });
      var q = '';

      FS.UI.openModal('ইউনিভার্সাল এন্ট্রি সংশোধন (নেগেটিভ গার্ডসহ)',
        '<div class="neo-inset muted" style="margin-bottom:8px;">যেকোনো লেজার এন্ট্রি নিরাপদে সংশোধন বা বাতিল করুন। কোনো ওয়ালেট ব্যালেন্স ঋণাত্মক (Negative) হয়ে গেলে সিস্টেম নিজে থেকেই পরিবর্তন ব্লক করবে।</div>' +
        '<input id="ue-q" class="neo-input" placeholder="রসিদ নং, নাম বা নোট দিয়ে খুঁজুন..." style="margin-bottom:10px;" />' +
        '<div id="ue-list" style="max-height:54vh;overflow-y:auto;"></div>',
        function() {
          function draw() {
            var ql = q.toLowerCase();
            var list = (state.ledger || []).slice().sort(function(a, b) { return Number(b.created_at) - Number(a.created_at); }).filter(function(t) {
              if (!ql) return true;
              return String(t.tx_id).toLowerCase().indexOf(ql) !== -1 ||
                     String(memMap[t.member_id] || '').toLowerCase().indexOf(ql) !== -1 ||
                     String(t.note || '').toLowerCase().indexOf(ql) !== -1;
            }).slice(0, 40);

            var box = document.getElementById('ue-list');
            box.innerHTML = list.map(function(t) {
              var isVoid = String(t.is_voided) === 'yes';
              var ageMin = Math.floor((Date.now() - Number(t.created_at || 0)) / 60000);
              var quickUndoLeft = Math.max(0, 15 - ageMin);
              return '<div class="neo-inset" style="margin-bottom:8px;' + (isVoid ? 'opacity:0.55;' : '') + '">' +
                '<div class="row-between">' +
                  '<div><strong>' + FS.esc(memMap[t.member_id] || 'সমিতি অফিস') + '</strong> • ' + FS.taka(t.amount) +
                  '<div class="muted">' + FS.esc(t.tx_id) + ' • ' + FS.esc(FS.TX_TYPE_LABELS[t.type] || t.type) + ' • ' + FS.toBn(t.period || '-') + '</div></div>' +
                  '<div class="row-gap" style="gap:5px;">' +
                    (!isVoid && quickUndoLeft > 0 ? '<span class="badge badge-coral">' + FS.toBn(quickUndoLeft) + 'মি.</span>' : '') +
                    '<button class="btn btn-sm btn-blue" data-ue-edit="' + FS.esc(t.tx_id) + '">সংশোধন</button>' +
                  '</div>' +
                '</div>' +
              '</div>';
            }).join('') || '<div class="muted-center">কোনো এন্ট্রি পাওয়া যায়নি।</div>';

            box.querySelectorAll('[data-ue-edit]').forEach(function(b) {
              b.onclick = function() {
                var tx = (state.ledger || []).find(function(x) { return x.tx_id === b.getAttribute('data-ue-edit'); });
                if (tx) openSingleEntryEditModal(tx, memMap[tx.member_id] || 'সমিতি অফিস');
              };
            });
          }
          draw();
          document.getElementById('ue-q').oninput = function(e) { q = e.target.value; draw(); };
        }
      );
    },

    /* ==================== 3. VALIDATION, FRAUD SCANNER & BLACKBOX ERROR LOGGER ==================== */
    openSecurityAuditToolsModal: function(state) {
      var checks = FS.ProTools.runValidationChecks(state);
      var errs = FS.ErrorLog ? FS.ErrorLog.list() : [];

      FS.UI.openModal('৫-পয়েন্ট ভ্যালিডেশন, ফ্রড স্ক্যান ও এরর লগার',
        '<div style="font-weight:700;margin-bottom:6px;">৫-পয়েন্ট অটো হিসাব যাচাই</div>' +
        '<div class="neo-inset" style="margin-bottom:12px;">' +
          checks.map(function(c) {
            return '<div class="perm-row"><span>' + FS.esc(c.label) + '</span>' +
              '<span class="badge ' + (c.ok ? 'badge-green' : 'badge-coral') + '">' + FS.esc(c.detail) + '</span></div>';
          }).join('') +
        '</div>' +
        '<div class="row-between" style="margin-bottom:6px;">' +
          '<strong>ফ্রড ও অসঙ্গতি স্ক্যানার</strong>' +
          '<button id="btn-run-fraud" class="btn btn-sm btn-coral">এখনই স্ক্যান করুন</button>' +
        '</div>' +
        '<div id="fraud-res-box" class="neo-inset muted" style="margin-bottom:12px;">উপরের বাটনে চাপলে ডুপ্লিকেট TrxID, অতিরিক্ত Void ও অস্বাভাবিক বড় লেনদেন যাচাই হবে।</div>' +
        '<div class="row-between" style="margin-bottom:6px;">' +
          '<strong>ব্ল্যাকবক্স এরর লগার (' + FS.toBn(errs.length) + ')</strong>' +
          '<button id="btn-clr-errs" class="btn btn-sm">ক্লিয়ার</button>' +
        '</div>' +
        '<div id="err-log-box" style="max-height:160px;overflow-y:auto;">' +
          (errs.length === 0
            ? '<div class="neo-inset muted-center">কোনো অ্যাপ ক্র্যাশ বা এরর নেই ✓</div>'
            : errs.slice(0, 15).map(function(er) {
                return '<div class="neo-inset" style="margin-bottom:5px;font-size:11.5px;"><strong>' + FS.esc(er.source) + '</strong> <span class="muted">(' + FS.formatDateBn(er.ts) + ')</span><div>' + FS.esc(er.message) + '</div></div>';
              }).join('')
          ) +
        '</div>',
        function() {
          document.getElementById('btn-run-fraud').onclick = async function() {
            var box = document.getElementById('fraud-res-box');
            box.textContent = 'স্ক্যান চলছে...';
            var r = await FS.Api.call('fraud_scan', { somity_id: FS.App.activeSomityId });
            if (!r.ok) { box.textContent = r.error || 'স্ক্যান ব্যর্থ'; return; }
            if (r.clean) {
              box.innerHTML = '<span class="badge badge-green">সবকিছু নিরাপদ ✓ (' + FS.toBn(r.scanned_tx) + ' লেনদেন ও ' + FS.toBn(r.scanned_payreqs) + ' রিকোয়েস্ট যাচাইকৃত)</span>';
            } else {
              box.innerHTML = r.alerts.map(function(a) {
                return '<div style="padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.2);"><strong style="color:var(--accent);">⚠ ' + FS.esc(a.title) + '</strong><div class="muted">' + FS.esc(a.detail) + '</div></div>';
              }).join('');
            }
          };
          document.getElementById('btn-clr-errs').onclick = function() {
            if (FS.ErrorLog) FS.ErrorLog.clear();
            document.getElementById('err-log-box').innerHTML = '<div class="neo-inset muted-center">এরর লগ পরিষ্কার করা হয়েছে ✓</div>';
            FS.UI.toast('এরর লগ ক্লিয়ার হয়েছে');
          };
        }
      );
    },

    /* ==================== 4. GLASS WIDGET CUSTOMIZER & READ-ONLY WEB PORTAL ==================== */
    openWidgetAndPortalModal: function(state) {
      var curHex = localStorage.getItem('fs_v1::global::widget_bg') || '#EAEFF5';
      var curOp = Number(localStorage.getItem('fs_v1::global::widget_op') || 92);
      var apiUrl = FS.getApiUrl();
      var portalUrl = apiUrl ? (apiUrl + (apiUrl.indexOf('?') === -1 ? '?' : '&') + 'a=portal') : '';

      var presets = [
        ['#EAEFF5', 'নিউ-গ্লাস লাইট'],
        ['#0F172A', 'ডার্ক গ্লাস'],
        ['#0F5132', 'এমারেল্ড গ্রিন'],
        ['#1E3A8A', 'রয়্যাল ব্লু'],
        ['#4C1D95', 'ডিপ ভায়োলেট']
      ];

      FS.UI.openModal('গ্লাস উইজেট কাস্টমাইজার ও ওয়েব পোর্টাল',
        '<div style="font-weight:700;margin-bottom:6px;">হোম-স্ক্রিন গ্লাস উইজেট রঙ ও স্বচ্ছতা</div>' +
        '<div class="row-gap" style="margin-bottom:10px;">' +
          presets.map(function(p) {
            return '<button type="button" class="color-swatch ' + (curHex === p[0] ? 'active' : '') + '" style="background:' + p[0] + ';" data-whex="' + p[0] + '" title="' + p[1] + '"></button>';
          }).join('') +
        '</div>' +
        '<label class="field-lbl">স্বচ্ছতা (Opacity): <strong id="w-op-lbl">' + FS.toBn(curOp) + '%</strong></label>' +
        '<input id="w-op-range" type="range" min="25" max="100" value="' + curOp + '" style="width:100%;" />' +
        '<button id="btn-w-apply" class="btn btn-coral" style="width:100%;margin-top:10px;">উইজেটে অ্যাপ্লাই করুন</button>' +
        '<hr style="border:none;border-top:1px solid rgba(148,163,184,0.25);margin:14px 0;" />' +
        '<div style="font-weight:700;margin-bottom:4px;">রিড-অনলি মেম্বার ওয়েব পোর্টাল</div>' +
        '<div class="muted" style="margin-bottom:8px;">যাঁদের ফোনে Android APK ইনস্টল করা সম্ভব নয় (যেমন iPhone বা কম্পিউটার), তাঁরা এই লিংক দিয়ে নিরাপদে নিজেদের হিসাব ও পাসবই দেখতে পারবেন।</div>' +
        (portalUrl
          ? '<div class="neo-inset" style="font-size:11.5px;word-break:break-all;margin-bottom:8px;">' + FS.esc(portalUrl) + '</div>' +
            '<div class="grid-2">' +
              '<button id="btn-pt-copy" class="btn btn-sm btn-gold">পোর্টাল লিংক কপি</button>' +
              '<button id="btn-pt-open" class="btn btn-sm btn-blue">ব্রাউজারে খুলুন</button>' +
            '</div>'
          : '<div class="neo-inset muted">ক্লাউড সার্ভার যুক্ত থাকলে ওয়েব পোর্টাল লিংক অটো তৈরি হবে।</div>'),
        function(root) {
          var selHex = curHex;
          root.querySelectorAll('[data-whex]').forEach(function(b) {
            b.onclick = function() {
              selHex = b.getAttribute('data-whex');
              root.querySelectorAll('[data-whex]').forEach(function(x) { x.classList.toggle('active', x === b); });
            };
          });
          document.getElementById('w-op-range').oninput = function(e) {
            document.getElementById('w-op-lbl').textContent = FS.toBn(e.target.value) + '%';
          };
          document.getElementById('btn-w-apply').onclick = function() {
            var op = Number(document.getElementById('w-op-range').value || 92);
            localStorage.setItem('fs_v1::global::widget_bg', selHex);
            localStorage.setItem('fs_v1::global::widget_op', String(op));
            if (global.FriendsBridge && typeof global.FriendsBridge.saveWidgetStyle === 'function') {
              global.FriendsBridge.saveWidgetStyle(selHex, op);
            }
            FS.UI.toast('গ্লাস উইজেট স্টাইল আপডেট হয়েছে ✓');
          };
          if (document.getElementById('btn-pt-copy')) {
            document.getElementById('btn-pt-copy').onclick = function() {
              if (navigator.clipboard) navigator.clipboard.writeText(portalUrl).then(function() { FS.UI.toast('ওয়েব পোর্টাল লিংক কপি হয়েছে ✓'); });
            };
          }
          if (document.getElementById('btn-pt-open')) {
            document.getElementById('btn-pt-open').onclick = function() {
              if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(portalUrl);
              else window.open(portalUrl, '_blank');
            };
          }
        }
      );
    }
  };

  function openSingleEntryEditModal(tx, memberName) {
    var isVoid = String(tx.is_voided) === 'yes';
    FS.UI.openModal('এন্ট্রি সংশোধন — ' + tx.tx_id,
      '<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">সদস্য: <strong>' + FS.esc(memberName) + '</strong> • ধরন: <strong>' + FS.esc(FS.TX_TYPE_LABELS[tx.type] || tx.type) + '</strong></div>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">টাকার পরিমাণ (৳)</label><input id="se-amt" type="number" class="neo-input" value="' + Number(tx.amount || 0) + '" /></div>' +
        '<div><label class="field-lbl">ওয়ালেট মাধ্যম</label><select id="se-acc" class="neo-select">' +
          ['cash', 'bkash', 'nagad', 'bank'].map(function(k) {
            return '<option value="' + k + '" ' + (tx.account_type === k ? 'selected' : '') + '>' + FS.WALLET_LABELS[k] + '</option>';
          }).join('') +
        '</select></div>' +
      '</div>' +
      '<label class="field-lbl">মাস / পিরিয়ড (YYYY-MM)</label><input id="se-per" class="neo-input" value="' + FS.esc(FS.normalizePeriod(tx.period || '')) + '" />' +
      '<label class="field-lbl">নোট</label><input id="se-note" class="neo-input" value="' + FS.esc(tx.note || '') + '" />' +
      '<label class="field-lbl">সংশোধনের কারণ (অডিট লগের জন্য)</label><input id="se-rsn" class="neo-input" placeholder="যেমন: ভুল অঙ্ক ঠিক করা হলো" />' +
      '<label class="row-gap" style="margin:10px 0;cursor:pointer;"><input type="checkbox" id="se-void" ' + (isVoid ? 'checked' : '') + ' /> <span>লেনদেনটি বাতিল (Void) মার্ক করুন</span></label>' +
      '<button id="btn-se-save" class="btn btn-coral" style="width:100%;margin-top:8px;">নিরাপদে আপডেট করুন</button>',
      function() {
        document.getElementById('btn-se-save').onclick = async function() {
          var r = await FS.Api.call('ledger_edit_safe', {
            somity_id: FS.App.activeSomityId,
            tx_id: tx.tx_id,
            amount: Number(document.getElementById('se-amt').value || 0),
            account_type: document.getElementById('se-acc').value,
            period: document.getElementById('se-per').value.trim(),
            note: document.getElementById('se-note').value.trim(),
            reason: document.getElementById('se-rsn').value.trim(),
            is_voided: document.getElementById('se-void').checked
          });
          FS.UI.toast(r.ok ? r.message : (r.error || 'সংশোধন ব্যর্থ'));
          if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
        };
      }
    );
  }
})(window);
