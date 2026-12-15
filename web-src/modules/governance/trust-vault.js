(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  var DOC_CATS = ['জমির দলিল', 'নামজারি / খতিয়ান', 'সমিতি নিবন্ধন', 'ট্রেড লাইসেন্স', 'ব্যাংক স্টেটমেন্ট', 'অন্যান্য দলিল'];
  var activeDocCat = 'all';

  /* ==================== 1. MAKER-CHECKER (2-PERSON APPROVAL QUEUE) ==================== */
  function renderMakerCheckerQueue(body, state) {
    var session = FS.Auth ? FS.Auth.getSession() : null;
    var myUid = session && session.user ? session.user.user_id : '';
    var canReview = ['owner', 'admin'].indexOf(state.role) !== -1;
    var mcLimit = Math.max(0, Number((state.settings && state.settings.maker_checker_limit) || 0));
    var list = (state.governance || []).filter(function(r) { return r.kind === 'maker_checker'; })
      .slice().sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); });
    var pending = list.filter(function(r) { return r.status === 'pending'; });

    body.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:6px;">' +
          '<div><strong>২-স্তরের অনুমোদন (Maker-Checker)</strong>' +
          '<div class="muted">' + (mcLimit > 0 ? ('বর্তমান সীমা: ' + FS.taka(mcLimit) + '+ লেনদেনে ২য় অনুমোদন বাধ্যতামূলক') : 'বর্তমানে বন্ধ আছে — সমিতি → সেটিংস থেকে সীমা চালু করুন') + '</div></div>' +
          '<span class="badge ' + (pending.length ? 'badge-coral' : 'badge-green') + '">' + FS.toBn(pending.length) + ' পেন্ডিং</span>' +
        '</div>' +
        '<div class="muted" style="font-size:11.5px;">ক্যাশিয়ার/স্টাফ বড় অঙ্কের ব্যয়, উত্তোলন, ঋণ বা বিনিয়োগ এন্ট্রি করলে Owner বা অন্য অ্যাডমিনের অনুমোদনেই চূড়ান্ত হবে (নিজের এন্ট্রি নিজে অনুমোদন করা যাবে না)।</div>' +
      '</div>' +
      (list.length === 0
        ? '<div class="neo-card muted-center">এখনো কোনো ২য় অনুমোদন (Maker-Checker) অনুরোধ আসেনি ✓</div>'
        : list.slice(0, 30).map(function(r) {
            var meta = FS.safeJson ? FS.safeJson(r.meta_json, {}) : {};
            var isPend = r.status === 'pending';
            var isSelfMaker = String(meta.maker_id || '') === myUid;
            var bCls = r.status === 'approved' ? 'badge-green' : (r.status === 'rejected' ? 'badge-coral' : 'badge-blue');
            var bTxt = r.status === 'approved' ? 'অনুমোদিত ✓' : (r.status === 'rejected' ? 'বাতিল' : 'অনুমোদন বাকি');
            return '<div class="neo-card" style="border-left:4px solid ' + (isPend ? '#F59E0B' : (r.status === 'approved' ? '#10B981' : '#DC2626')) + ';">' +
              '<div class="row-between">' +
                '<div><strong>' + FS.esc(r.title) + '</strong> <span class="badge">' + FS.esc(r.ref_no) + '</span></div>' +
                '<span class="badge ' + bCls + '">' + bTxt + '</span>' +
              '</div>' +
              '<div class="muted" style="margin-top:4px;">এন্ট্রিদাতা (Maker): <strong>' + FS.esc(meta.maker_name || r.created_by) + '</strong> • ওয়ালেট: ' + FS.esc(FS.WALLET_LABELS[meta.account_type] || meta.account_type || 'নগদ') + ' • ' + FS.formatDateBn(r.created_at) + '</div>' +
              (meta.payload && meta.payload.note ? '<div class="muted" style="margin-top:2px;">বিবরণ: ' + FS.esc(meta.payload.note) + '</div>' : '') +
              (meta.checker_name ? '<div class="muted" style="margin-top:2px;">যাচাইকারী (Checker): <strong>' + FS.esc(meta.checker_name) + '</strong>' + (meta.admin_note ? (' • ' + FS.esc(meta.admin_note)) : '') + '</div>' : '') +
              (isPend && canReview
                ? (isSelfMaker
                    ? '<div class="muted" style="margin-top:7px;color:var(--accent);font-size:11.5px;">আপনি নিজেই এই এন্ট্রির Maker — অন্য অ্যাডমিন বা Owner অনুমোদন করবেন।</div>'
                    : '<div class="row-gap" style="margin-top:9px;justify-content:flex-end;gap:6px;">' +
                        '<button class="btn btn-sm btn-green" data-mc-dec="approve" data-mc-id="' + FS.esc(r.gov_id) + '">অনুমোদন ও কার্যকর ✓</button>' +
                        '<button class="btn btn-sm btn-danger" data-mc-dec="reject" data-mc-id="' + FS.esc(r.gov_id) + '">বাতিল</button>' +
                      '</div>')
                : '') +
            '</div>';
          }).join(''));

    body.querySelectorAll('[data-mc-dec]').forEach(function(btn) {
      btn.onclick = async function() {
        var dec = btn.getAttribute('data-mc-dec');
        var gid = btn.getAttribute('data-mc-id');
        btn.disabled = true;
        var r = await FS.Api.call('maker_checker_review', { somity_id: FS.App.activeSomityId, gov_id: gid, decision: dec });
        FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
        if (r.ok) FS.App.refreshActive(true);
        else btn.disabled = false;
      };
    });
  }

  /* ==================== 2. WELFARE / EMERGENCY FUND (ISOLATED FROM SHARES & PROFIT) ==================== */
  function renderWelfareFund(slot, state, isStaff, isAdmin) {
    var c = FS.LedgerCalc.compute(state);
    var memMap = {};
    (state.members || []).forEach(function(m) { memMap[m.member_id] = m; });
    var wTxs = (state.ledger || []).filter(function(t) {
      return String(t.is_voided) !== 'yes' && (t.type === 'welfare_in' || t.type === 'welfare_out');
    }).sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); });

    slot.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:8px;">' +
          '<div><strong>কল্যাণ ও জরুরি তহবিল</strong><div class="muted">মূল শেয়ার ও লভ্যাংশ থেকে সম্পূর্ণ আলাদা তহবিল</div></div>' +
          '<span class="badge badge-green">স্থিতি: ' + FS.taka(c.welfareBalance || 0) + '</span>' +
        '</div>' +
        '<div class="grid-2" style="margin-bottom:10px;">' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">মোট কল্যাণ জমা</div><strong style="color:var(--accent-green);">' + FS.taka(c.welfareIn || 0) + '</strong></div>' +
          '<div class="neo-inset" style="padding:9px;"><div class="muted">মোট সাহায্য ব্যয়</div><strong style="color:var(--accent);">' + FS.taka(c.welfareOut || 0) + '</strong></div>' +
        '</div>' +
        (isStaff
          ? '<div class="grid-2" style="gap:8px;">' +
              '<button id="btn-wf-in" class="btn btn-sm btn-green">+ কল্যাণ জমা</button>' +
              '<button id="btn-wf-out" class="btn btn-sm btn-coral">− জরুরি সাহায্য ব্যয়</button>' +
            '</div>'
          : '') +
      '</div>' +
      '<div class="neo-card">' +
        '<h3 style="margin:0 0 8px;">কল্যাণ তহবিলের ইতিহাস (' + FS.toBn(wTxs.length) + ')</h3>' +
        (wTxs.length === 0
          ? '<div class="muted-center">এখনো কল্যাণ তহবিলে কোনো লেনদেন এন্ট্রি হয়নি।</div>'
          : wTxs.slice(0, 60).map(function(tx) {
              var isOut = tx.type === 'welfare_out';
              var m = memMap[tx.member_id];
              var who = m ? m.name : (tx.member_id === '__OTHER_MEMBER__' ? 'সদস্য' : 'সমিতি কল্যাণ ফান্ড');
              return '<div class="matrix-row">' +
                '<div><strong>' + FS.esc(who) + '</strong> <span class="badge ' + (isOut ? 'badge-coral' : 'badge-green') + '">' + (isOut ? 'সাহায্য ব্যয়' : 'কল্যাণ জমা') + '</span>' +
                '<div class="muted">' + FS.formatDateBn(tx.created_at) + ' • ' + FS.esc(FS.WALLET_LABELS[tx.account_type] || tx.account_type) + (tx.note ? (' • ' + FS.esc(tx.note)) : '') + '</div></div>' +
                '<strong style="color:' + (isOut ? 'var(--accent)' : 'var(--accent-green)') + ';">' + (isOut ? '- ' : '+ ') + FS.taka(tx.amount) + '</strong>' +
              '</div>';
            }).join('')) +
      '</div>';

    function openWelfareModal(isOut) {
      var activeMems = (state.members || []).filter(function(m) { return m.status === 'active'; });
      var mcLimit = Math.max(0, Number((state.settings && state.settings.maker_checker_limit) || 0));
      var needMcWarn = isOut && state.role !== 'owner' && mcLimit > 0;
      FS.UI.openModal(isOut ? 'কল্যাণ তহবিল থেকে জরুরি সাহায্য ব্যয়' : 'কল্যাণ তহবিলে জমা',
        '<label class="field-lbl">' + (isOut ? 'সাহায্যগ্রহীতা সদস্য (ঐচ্ছিক)' : 'সদস্য নির্বাচন (ঐচ্ছিক)') + '</label>' +
        '<select id="wf-mem" class="neo-select"><option value="">-- সাধারণ / উল্লেখ নেই --</option>' +
          activeMems.map(function(m) { return '<option value="' + FS.esc(m.member_id) + '">' + FS.esc(m.name) + ' (#' + FS.padMemberNo(m.member_no) + ')</option>'; }).join('') +
        '</select>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">টাকার পরিমাণ (৳) *</label><input id="wf-amt" type="number" class="neo-input" value="' + (isOut ? '1000' : '100') + '" /></div>' +
          '<div><label class="field-lbl">মাধ্যম</label><select id="wf-acc" class="neo-select">' + FS.UI.walletOptionsHtml('cash') + '</select></div>' +
        '</div>' +
        '<label class="field-lbl">বিবরণ / কারণ *</label>' +
        '<input id="wf-note" class="neo-input" placeholder="' + (isOut ? 'যেমন: চিকিৎসা / জরুরি বিপদে সাহায্য' : 'যেমন: মাসিক কল্যাণ চাঁদা') + '" />' +
        (needMcWarn ? '<div class="muted" style="margin-top:6px;font-size:11.5px;color:var(--accent);">বিঃদ্রঃ ' + FS.taka(mcLimit) + '+ ব্যয় হলে Owner/অন্য অ্যাডমিনের ২য় অনুমোদন লাগবে।</div>' : '') +
        '<button id="btn-wf-save" class="btn ' + (isOut ? 'btn-coral' : 'btn-green') + '" style="width:100%;margin-top:12px;">সংরক্ষণ করুন ✓</button>',
        function() {
          document.getElementById('btn-wf-save').onclick = async function() {
            var amt = Number(document.getElementById('wf-amt').value || 0);
            if (amt <= 0) return FS.UI.toast('সঠিক টাকার অঙ্ক দিন');
            var acc = document.getElementById('wf-acc').value;
            var note = document.getElementById('wf-note').value.trim();
            var mid = document.getElementById('wf-mem').value;
            if (isOut && amt > (c.welfareBalance || 0)) {
              return FS.UI.toast('কল্যাণ তহবিলে পর্যাপ্ত স্থিতি নেই (বর্তমান: ' + FS.taka(c.welfareBalance || 0) + ')');
            }
            var payload = {
              type: isOut ? 'welfare_out' : 'welfare_in',
              member_id: mid,
              amount: amt,
              account_type: acc,
              period: FS.curPeriod(),
              note: note || (isOut ? 'জরুরি কল্যাণ সাহায্য' : 'কল্যাণ তহবিল জমা')
            };
            FS.UI.closeModal();
            await FS.Sync.enqueue(FS.App.activeSomityId, 'ledger_add', payload);
            FS.UI.toast(needMcWarn && amt >= mcLimit ? '২য় অনুমোদনের (Maker-Checker) জন্য পাঠানো হয়েছে ✓' : 'কল্যাণ তহবিল আপডেট হয়েছে ✓');
            FS.App.refreshActive(true);
          };
        }
      );
    }

    if (document.getElementById('btn-wf-in')) document.getElementById('btn-wf-in').onclick = function() { openWelfareModal(false); };
    if (document.getElementById('btn-wf-out')) document.getElementById('btn-wf-out').onclick = function() { openWelfareModal(true); };
  }

  /* ==================== 3. SOCIETY DOCUMENT & DEED VAULT (READ-ONLY FOR MEMBERS) ==================== */
  function renderDocumentVault(slot, state, canManage) {
    var docs = (state.governance || []).filter(function(r) {
      return r.kind === 'doc_vault' && r.status !== 'deleted';
    }).slice().sort(function(a, b) { return Number(b.created_at || 0) - Number(a.created_at || 0); });

    var filtered = activeDocCat === 'all' ? docs : docs.filter(function(d) {
      var m = FS.safeJson ? FS.safeJson(d.meta_json, {}) : {};
      return m.category === activeDocCat;
    });

    slot.innerHTML =
      '<div class="neo-card">' +
        '<div class="row-between" style="margin-bottom:8px;">' +
          '<div><strong>সমিতির ডকুমেন্ট ও দলিল ভল্ট (' + FS.toBn(docs.length) + ')</strong>' +
          '<div class="muted">জমির দলিল, নামজারি, নিবন্ধন, লাইসেন্স ও ব্যাংক স্টেটমেন্ট</div></div>' +
          (canManage ? '<button id="btn-dv-add" class="btn btn-sm btn-coral">+ নতুন দলিল</button>' : '') +
        '</div>' +
        '<div class="chip-bar" style="padding:0;">' +
          '<button class="chip-btn ' + (activeDocCat === 'all' ? 'active' : '') + '" data-dvcat="all">সব (' + FS.toBn(docs.length) + ')</button>' +
          DOC_CATS.map(function(cat) {
            return '<button class="chip-btn ' + (activeDocCat === cat ? 'active' : '') + '" data-dvcat="' + FS.esc(cat) + '">' + FS.esc(cat) + '</button>';
          }).join('') +
        '</div>' +
      '</div>' +
      (filtered.length === 0
        ? '<div class="neo-card muted-center">এই ক্যাটাগরিতে এখনো কোনো দলিল বা ডকুমেন্ট যুক্ত করা হয়নি।</div>'
        : filtered.map(function(d) {
            var meta = FS.safeJson ? FS.safeJson(d.meta_json, {}) : {};
            return '<div class="neo-card">' +
              '<div class="row-between" style="align-items:flex-start;">' +
                '<div>' +
                  '<div style="font-weight:700;font-size:14.5px;">' + FS.esc(d.title) + '</div>' +
                  '<div class="muted">' + FS.esc(meta.category || 'দলিল') + ' • নং: ' + FS.esc(d.ref_no || '-') + ' • তারিখ: ' + FS.esc(d.record_date || '-') + '</div>' +
                  (meta.note ? '<div class="muted" style="margin-top:3px;">' + FS.esc(meta.note) + '</div>' : '') +
                '</div>' +
                '<span class="badge ' + (meta.visibility === 'committee' ? 'badge-coral' : 'badge-green') + '">' + (meta.visibility === 'committee' ? 'শুধু কমিটি' : 'সবার জন্য ✓') + '</span>' +
              '</div>' +
              (meta.image_url ? '<div style="margin-top:8px;"><img src="' + FS.esc(meta.image_url) + '" style="width:100%;max-height:170px;object-fit:cover;border-radius:12px;cursor:pointer;" data-dv-img="' + FS.esc(d.gov_id) + '" alt="দলিল" /></div>' : '') +
              '<div class="row-gap" style="margin-top:9px;justify-content:flex-end;gap:6px;">' +
                (meta.image_url ? '<button class="btn btn-sm btn-blue" data-dv-img="' + FS.esc(d.gov_id) + '">বড় করে দেখুন</button>' : '') +
                (meta.doc_url ? '<button class="btn btn-sm btn-gold" data-dv-link="' + FS.esc(meta.doc_url) + '">ড্রাইভ / PDF খুলুন ↗</button>' : '') +
                (canManage ? '<button class="btn btn-sm btn-danger" data-dv-del="' + FS.esc(d.gov_id) + '">মুছুন</button>' : '') +
              '</div>' +
            '</div>';
          }).join(''));

    slot.querySelectorAll('[data-dvcat]').forEach(function(b) {
      b.onclick = function() {
        activeDocCat = b.getAttribute('data-dvcat');
        renderDocumentVault(slot, state, canManage);
      };
    });
    slot.querySelectorAll('[data-dv-img]').forEach(function(el) {
      el.onclick = function() {
        var doc = docs.find(function(x) { return x.gov_id === el.getAttribute('data-dv-img'); });
        if (!doc) return;
        var meta = FS.safeJson ? FS.safeJson(doc.meta_json, {}) : {};
        if (FS._ChatActions && typeof FS._ChatActions.openImageLightbox === 'function') {
          FS._ChatActions.openImageLightbox(meta.image_url, doc.title, doc.record_date);
        } else {
          FS.UI.openModal(doc.title, '<img src="' + FS.esc(meta.image_url) + '" style="width:100%;border-radius:12px;" alt="" />');
        }
      };
    });
    slot.querySelectorAll('[data-dv-link]').forEach(function(btn) {
      btn.onclick = function() {
        var url = btn.getAttribute('data-dv-link');
        if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') {
          global.FriendsBridge.openExternalUrl(url);
        } else {
          window.open(url, '_blank');
        }
      };
    });
    slot.querySelectorAll('[data-dv-del]').forEach(function(btn) {
      btn.onclick = function() {
        var gid = btn.getAttribute('data-dv-del');
        FS.UI.confirmModal('ডকুমেন্ট মুছুন', 'আপনি কি এই দলিলটি ভল্ট থেকে মুছে ফেলতে চান?', 'হ্যাঁ, মুছুন', async function() {
          var r = await FS.Api.call('doc_vault_delete', { somity_id: FS.App.activeSomityId, gov_id: gid });
          FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
          if (r.ok) FS.App.refreshActive(true);
        }, true);
      };
    });
    if (document.getElementById('btn-dv-add')) {
      document.getElementById('btn-dv-add').onclick = function() {
        var imgData = '';
        FS.UI.openModal('নতুন দলিল / ডকুমেন্ট সংরক্ষণ',
          '<label class="field-lbl">শিরোনাম *</label><input id="dv-title" class="neo-input" placeholder="যেমন: মিরপুর ১০ শতক জমির সাফ-কবলা দলিল" />' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">ক্যাটাগরি</label><select id="dv-cat" class="neo-select">' +
              DOC_CATS.map(function(c) { return '<option>' + FS.esc(c) + '</option>'; }).join('') +
            '</select></div>' +
            '<div><label class="field-lbl">দলিল / রেফারেন্স নং</label><input id="dv-ref" class="neo-input" placeholder="যেমন: দলিল-৪৫১২" /></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div><label class="field-lbl">তারিখ</label><input id="dv-date" type="date" class="neo-input" value="' + new Date().toISOString().slice(0, 10) + '" /></div>' +
            '<div><label class="field-lbl">কারা দেখতে পারবে</label><select id="dv-vis" class="neo-select"><option value="members">সব সদস্য (রিড-অনলি)</option><option value="committee">শুধু অ্যাডমিন ও কমিটি</option></select></div>' +
          '</div>' +
          '<label class="field-lbl">Google Drive / PDF লিংক (ঐচ্ছিক)</label><input id="dv-url" type="url" class="neo-input" placeholder="https://drive.google.com/..." />' +
          '<label class="field-lbl">দলিলের ছবি সংযুক্ত করুন (ঐচ্ছিক, অটো কমপ্রেস)</label><input id="dv-file" type="file" accept="image/*" class="neo-input" />' +
          '<img id="dv-prev" class="hidden" style="width:100%;max-height:130px;object-fit:cover;border-radius:10px;margin-top:6px;" alt="" />' +
          '<label class="field-lbl">সংক্ষিপ্ত নোট</label><input id="dv-note" class="neo-input" placeholder="যেমন: মূল কপি সভাপতির কাছে সংরক্ষিত" />' +
          '<button id="btn-dv-save" class="btn btn-coral" style="width:100%;margin-top:14px;">ভল্টে সংরক্ষণ করুন ✓</button>',
          function() {
            document.getElementById('dv-file').onchange = async function(e) {
              var f = e.target.files && e.target.files[0];
              if (!f) return;
              imgData = await FS.UI.compressImageFile(f, 380);
              var prev = document.getElementById('dv-prev');
              prev.src = imgData;
              prev.classList.remove('hidden');
              FS.UI.toast('দলিলের ছবি কমপ্রেস হয়েছে ✓');
            };
            document.getElementById('btn-dv-save').onclick = async function() {
              var b = document.getElementById('btn-dv-save');
              b.disabled = true; b.textContent = 'সংরক্ষণ হচ্ছে...';
              var r = await FS.Api.call('doc_vault_save', {
                somity_id: FS.App.activeSomityId,
                title: document.getElementById('dv-title').value.trim(),
                category: document.getElementById('dv-cat').value,
                ref_no: document.getElementById('dv-ref').value.trim(),
                doc_date: document.getElementById('dv-date').value,
                visibility: document.getElementById('dv-vis').value,
                doc_url: document.getElementById('dv-url').value.trim(),
                image_url: imgData,
                note: document.getElementById('dv-note').value.trim()
              });
              b.disabled = false; b.textContent = 'ভল্টে সংরক্ষণ করুন ✓';
              FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
            };
          }
        );
      };
    }
  }

  FS._TrustVault = {
    renderMakerCheckerQueue: renderMakerCheckerQueue,
    renderWelfareFund: renderWelfareFund,
    renderDocumentVault: renderDocumentVault
  };
})(window);
