(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var userQuery = '';
  var userFilter = 'all'; // all | online | dau | inactive

  function presenceBadgeHtml(ts) {
    var p = FS.formatLastActiveBn ? FS.formatLastActiveBn(ts) : { online: false, label: '-' };
    return p.online
      ? '<span class="badge badge-green">🟢 অনলাইন</span>'
      : '<span class="badge">⚪ ' + FS.esc(p.label) + '</span>';
  }

  function openTempPinModal(u) {
    FS.UI.openModal('ইমার্জেন্সি অস্থায়ী PIN — ' + (u.name || 'ইউজার'),
      '<div class="neo-inset muted" style="margin-bottom:10px;font-size:12px;">' +
        'অস্থায়ী PIN সেট করলে ইউজারের বর্তমান সেশন লগআউট হবে এবং প্রথম লগইনেই নতুন গোপন PIN সেট করতে হবে।' +
      '</div>' +
      '<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
        '<strong>' + FS.esc(u.name) + '</strong> • ' + FS.toBn(u.phone) +
      '</div>' +
      '<label class="field-lbl">নতুন অস্থায়ী PIN (কমপক্ষে ৪ ডিজিট) *</label>' +
      '<input id="sa-tpin-val" type="text" inputmode="numeric" class="neo-input" placeholder="যেমন: 4321" />' +
      '<button id="btn-sa-tpin-go" class="btn btn-coral" style="width:100%;margin-top:12px;">অস্থায়ী PIN সেট করুন</button>',
      function() {
        document.getElementById('btn-sa-tpin-go').onclick = async function() {
          var pin = document.getElementById('sa-tpin-val').value.trim();
          if (pin.length < 4) return FS.UI.toast('কমপক্ষে ৪ ডিজিটের PIN দিন');
          var b = document.getElementById('btn-sa-tpin-go');
          b.disabled = true; b.textContent = 'সেট হচ্ছে...';
          var pinH = await FS.Auth.hashPin(u.phone, pin);
          var r = await FS.Api.call('admin_user_temp_pin', { target_user_id: u.user_id, temp_pin: pin, temp_pin_hash: pinH });
          b.disabled = false; b.textContent = 'অস্থায়ী PIN সেট করুন';
          if (!r.ok) return FS.UI.toast(r.error || 'ব্যর্থ');
          FS.UI.closeModal();
          var msg = 'আসসালামু আলাইকুম ' + (u.name || '') + ', আপনার ফ্রেন্ডস সমবায় সমিতি অ্যাপের অস্থায়ী PIN: ' + pin + ' (মোবাইল: ' + u.phone + ')। প্রথম লগইনেই নতুন গোপন PIN সেট করুন।';
          FS.UI.openModal('অস্থায়ী PIN প্রস্তুত ✓',
            '<div class="neo-inset" style="margin-bottom:12px;font-size:13px;">' +
              '<div><strong>ইউজার:</strong> ' + FS.esc(u.name) + ' (' + FS.toBn(u.phone) + ')</div>' +
              '<div><strong>অস্থায়ী PIN:</strong> <span class="badge badge-coral">' + FS.esc(pin) + '</span></div>' +
            '</div>' +
            '<div class="grid-2" style="gap:8px;">' +
              '<button id="btn-satp-sms" class="btn btn-sm btn-blue">SMS পাঠান</button>' +
              '<button id="btn-satp-wa" class="btn btn-sm btn-green">WhatsApp পাঠান</button>' +
            '</div>',
            function() {
              document.getElementById('btn-satp-sms').onclick = function() { FS.UI.sendFreeSms(u.phone, msg); };
              document.getElementById('btn-satp-wa').onclick = function() { FS.UI.sendFreeWhatsApp(u.phone, msg); };
            }
          );
        };
      }
    );
  }

  function openSomityUsersModal(somityObj) {
    FS.UI.openModal('সদস্য ও অ্যাক্টিভিটি — ' + (somityObj.name || 'সমিতি'),
      '<div id="sa-su-root"><div class="neo-inset muted-center">সদস্যদের লাইভ স্ট্যাটাস লোড হচ্ছে...</div></div>',
      async function() {
        var r = await FS.Api.call('admin_somity_users', { somity_id: somityObj.somity_id });
        var root = document.getElementById('sa-su-root');
        if (!root) return;
        if (!r || !r.ok) {
          root.innerHTML = '<div class="neo-inset muted-center">' + FS.esc((r && r.error) || 'লোড ব্যর্থ') + '</div>';
          return;
        }
        var users = r.users || [];
        root.innerHTML =
          '<div class="grid-2" style="margin-bottom:10px;">' +
            '<div class="neo-inset" style="padding:8px;"><div class="muted">মোট / অ্যাপ যুক্ত</div><strong>' + FS.toBn(r.total_members || 0) + ' / ' + FS.toBn(r.app_linked_count || 0) + ' জন</strong></div>' +
            '<div class="neo-inset" style="padding:8px;"><div class="muted">এখন অনলাইন</div><strong style="color:var(--accent-green);">🟢 ' + FS.toBn(r.online_count || 0) + ' জন</strong></div>' +
          '</div>' +
          '<div style="max-height:54vh;overflow-y:auto;">' +
            (users.length === 0
              ? '<div class="muted-center">কোনো সক্রিয় সদস্য নেই।</div>'
              : users.map(function(u) {
                  return '<div class="neo-inset" style="margin-bottom:7px;padding:9px;font-size:12.5px;">' +
                    '<div class="row-between" style="align-items:flex-start;">' +
                      '<div><strong>' + FS.esc(u.name) + '</strong> <span class="badge badge-blue">' + FS.esc(FS.ROLE_LABELS[u.role] || u.role) + '</span>' +
                        '<div class="muted" style="margin-top:2px;">' + FS.toBn(u.phone) + (u.app_linked ? '' : ' • অফলাইন সদস্য') + '</div></div>' +
                      presenceBadgeHtml(u.last_active_at) +
                    '</div>' +
                    (u.app_linked && u.role !== 'owner'
                      ? '<div class="row-gap" style="margin-top:7px;justify-content:flex-end;">' +
                          '<button class="btn btn-sm btn-gold" data-su-mkown="' + FS.esc(u.user_id) + '" data-su-name="' + FS.esc(u.name) + '">Owner হস্তান্তর</button>' +
                        '</div>'
                      : '') +
                  '</div>';
                }).join('')) +
          '</div>';

        root.querySelectorAll('[data-su-mkown]').forEach(function(btn) {
          btn.onclick = function() {
            var targetUid = btn.getAttribute('data-su-mkown');
            var targetName = btn.getAttribute('data-su-name');
            FS.UI.confirmModal('ইমার্জেন্সি Owner হস্তান্তর',
              'আপনি কি নিশ্চিতভাবে "' + somityObj.name + '"-এর Owner দায়িত্ব ' + targetName + '-এর কাছে হস্তান্তর করতে চান?',
              'হ্যাঁ, Owner করুন',
              async function() {
                var tr = await FS.Api.call('member_transfer_owner', { somity_id: somityObj.somity_id, target_user_id: targetUid });
                FS.UI.toast(tr.ok ? tr.message : (tr.error || 'ব্যর্থ'));
                if (tr.ok) {
                  FS.UI.closeModal();
                  FS.AppAdmin.render(document.getElementById('view-app-admin'), true);
                }
              }, true
            );
          };
        });
      }
    );
  }

  function openSomityMetaModal(somityObj) {
    var m = somityObj.meta || {};
    FS.UI.openModal('প্ল্যান, লিমিট ও নোটিশ — ' + (somityObj.name || 'সমিতি'),
      '<label class="field-lbl">এই সমিতির জন্য নির্দিষ্ট নোটিশ (হোম পেজে দেখাবে)</label>' +
      '<textarea id="sm-notice" class="neo-textarea" rows="2" placeholder="খালি রাখলে কোনো নোটিশ দেখাবে না">' + FS.esc(m.somity_notice || '') + '</textarea>' +
      '<div class="grid-2">' +
        '<div><label class="field-lbl">সর্বোচ্চ সদস্য সীমা (০ = সীমাহীন)</label><input id="sm-maxmem" type="number" class="neo-input" value="' + Number(m.max_members || 0) + '" /></div>' +
        '<div><label class="field-lbl">সাবস্ক্রিপশন মেয়াদ (ঐচ্ছিক)</label><input id="sm-exp" type="date" class="neo-input" value="' + FS.esc(m.expiry_date || '') + '" /></div>' +
      '</div>' +
      '<label class="field-lbl">স্থগিত (Suspend) কারণ (শুধু স্থগিত থাকলে দেখাবে)</label>' +
      '<input id="sm-susp" class="neo-input" value="' + FS.esc(m.suspend_reason || '') + '" placeholder="যেমন: মেয়াদ শেষ / যাচাই বাকি" />' +
      '<button id="btn-sm-save" class="btn btn-coral" style="width:100%;margin-top:14px;">সেভ করুন ✓</button>',
      function() {
        document.getElementById('btn-sm-save').onclick = async function() {
          var b = document.getElementById('btn-sm-save');
          b.disabled = true; b.textContent = 'সেভ হচ্ছে...';
          var r = await FS.Api.call('admin_set_somity_meta', {
            somity_id: somityObj.somity_id,
            somity_notice: document.getElementById('sm-notice').value.trim(),
            max_members: Math.max(0, Number(document.getElementById('sm-maxmem').value || 0)),
            expiry_date: document.getElementById('sm-exp').value.trim(),
            suspend_reason: document.getElementById('sm-susp').value.trim()
          });
          b.disabled = false; b.textContent = 'সেভ করুন ✓';
          FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
          if (r.ok) {
            FS.UI.closeModal();
            FS.AppAdmin.render(document.getElementById('view-app-admin'), true);
          }
        };
      }
    );
  }

  function renderGlobalUsersTab(slot) {
    slot.innerHTML =
      '<div class="neo-card" style="padding:12px;">' +
        '<div class="row-gap" style="flex-wrap:nowrap;margin-bottom:8px;">' +
          '<input id="sa-usr-q" class="neo-input" value="' + FS.esc(userQuery) + '" placeholder="নাম, মোবাইল নম্বর বা ইউজার আইডি খুঁজুন..." style="flex:1;" />' +
          '<button id="btn-sa-usr-go" class="btn btn-sm btn-blue">খুঁজুন</button>' +
        '</div>' +
        '<div class="chip-bar" style="padding:0;">' +
          [['all', 'সব ইউজার'], ['online', '🟢 অনলাইন'], ['dau', 'আজ অ্যাক্টিভ'], ['inactive', 'নিষ্ক্রিয় ৩০+ দিন']].map(function(c) {
            return '<button class="chip-btn ' + (userFilter === c[0] ? 'active' : '') + '" data-suf="' + c[0] + '">' + c[1] + '</button>';
          }).join('') +
        '</div>' +
      '</div>' +
      '<div id="sa-usr-list"><div class="neo-card muted-center">ইউজার তালিকা লোড হচ্ছে...</div></div>';

    var loadedUsers = [];
    async function loadUsers(offset, append) {
      var listEl = document.getElementById('sa-usr-list');
      if (!append && listEl) listEl.innerHTML = '<div class="neo-card muted-center">ইউজার তালিকা লোড হচ্ছে...</div>';
      var r = await FS.Api.call('admin_users_list', { query: userQuery, filter: userFilter, offset: offset || 0, limit: 50 });
      listEl = document.getElementById('sa-usr-list');
      if (!listEl) return;
      if (!r || !r.ok) {
        listEl.innerHTML = '<div class="neo-card muted-center">' + FS.esc((r && r.error) || 'লোড ব্যর্থ') + '</div>';
        return;
      }
      loadedUsers = append ? loadedUsers.concat(r.users || []) : (r.users || []);
      if (!loadedUsers.length) {
        listEl.innerHTML = '<div class="glass-card muted-center">এই ফিল্টারে কোনো ইউজার পাওয়া যায়নি।</div>';
        return;
      }
      listEl.innerHTML =
        '<div class="muted" style="margin-bottom:8px;font-size:12px;">মোট পাওয়া গেছে: <strong>' + FS.toBn(r.total || loadedUsers.length) + ' জন</strong></div>' +
        loadedUsers.map(function(u) {
          var somTags = (u.somities || []).map(function(sm) {
            return '<span class="badge">' + FS.esc(sm.somity_name) + ' (' + FS.esc(FS.ROLE_LABELS[sm.role] || sm.role) + ')</span>';
          }).join(' ');
          return '<div class="neo-card">' +
            '<div class="row-between" style="align-items:flex-start;">' +
              '<div>' +
                '<div style="font-weight:700;font-size:15px;">' + FS.esc(u.name) + (u.is_app_admin ? ' <span class="badge badge-coral">Super Admin</span>' : '') + '</div>' +
                '<div class="muted">' + FS.toBn(u.phone) + ' • ' + FS.esc(u.user_id) + (u.must_change_pin ? ' • <span style="color:var(--accent);">PIN পরিবর্তন বাকি</span>' : '') + '</div>' +
              '</div>' +
              presenceBadgeHtml(u.last_active_at) +
            '</div>' +
            (somTags ? '<div class="row-gap" style="margin-top:7px;gap:5px;">' + somTags + '</div>' : '<div class="muted" style="margin-top:5px;font-size:11.5px;">কোনো সমিতিতে যুক্ত নেই</div>') +
            (!u.is_app_admin
              ? '<div class="row-gap" style="margin-top:10px;justify-content:flex-end;gap:6px;">' +
                  '<button class="btn btn-sm btn-gold" data-su-tpin="' + FS.esc(u.user_id) + '">অস্থায়ী PIN</button>' +
                  '<button class="btn btn-sm btn-danger" data-su-flog="' + FS.esc(u.user_id) + '">ফোর্স লগআউট</button>' +
                '</div>'
              : '') +
          '</div>';
        }).join('') +
        (r.has_more ? '<button id="btn-sa-usr-more" class="btn btn-sm btn-blue" style="width:100%;margin-top:6px;">আরও ইউজার দেখুন</button>' : '');

      listEl.querySelectorAll('[data-su-flog]').forEach(function(btn) {
        btn.onclick = function() {
          var uid = btn.getAttribute('data-su-flog');
          var u = loadedUsers.find(function(x) { return x.user_id === uid; });
          FS.UI.confirmModal('ফোর্স লগআউট নিশ্চিত করুন',
            'আপনি কি ' + (u ? u.name : uid) + '-এর সক্রিয় সেশন তাৎক্ষণিকভাবে বাতিল করতে চান?',
            'হ্যাঁ, লগআউট করুন',
            async function() {
              var res = await FS.Api.call('admin_user_force_logout', { target_user_id: uid });
              FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
              if (res.ok) loadUsers(0, false);
            }, true
          );
        };
      });
      listEl.querySelectorAll('[data-su-tpin]').forEach(function(btn) {
        btn.onclick = function() {
          var uid = btn.getAttribute('data-su-tpin');
          var u = loadedUsers.find(function(x) { return x.user_id === uid; });
          if (u) openTempPinModal(u);
        };
      });
      if (document.getElementById('btn-sa-usr-more')) {
        document.getElementById('btn-sa-usr-more').onclick = function() { loadUsers(loadedUsers.length, true); };
      }
    }

    document.getElementById('btn-sa-usr-go').onclick = function() {
      userQuery = document.getElementById('sa-usr-q').value.trim();
      loadUsers(0, false);
    };
    document.getElementById('sa-usr-q').onkeydown = function(e) {
      if (e.key === 'Enter') { userQuery = document.getElementById('sa-usr-q').value.trim(); loadUsers(0, false); }
    };
    slot.querySelectorAll('[data-suf]').forEach(function(b) {
      b.onclick = function() {
        userFilter = b.getAttribute('data-suf');
        slot.querySelectorAll('[data-suf]').forEach(function(x) { x.classList.toggle('active', x === b); });
        loadUsers(0, false);
      };
    });

    loadUsers(0, false);
  }

  function renderServerHealthHtml(data) {
    var h = (data && data.server_health) || { props_kb: 0, props_limit_kb: 500, keep_warm_active: false };
    var pct = Math.min(100, Math.round((Number(h.props_kb || 0) / Math.max(1, Number(h.props_limit_kb || 500))) * 100));
    return '<div class="neo-card">' +
      '<div class="row-between" style="margin-bottom:8px;">' +
        '<div><strong>সার্ভার হেলথ ও কোটা মনিটর</strong><div class="muted">GAS ScriptProperties ও কোল্ড-স্টার্ট সুরক্ষা</div></div>' +
        '<span class="badge ' + (h.keep_warm_active ? 'badge-green' : 'badge-coral') + '">' + (h.keep_warm_active ? 'Keep-Warm চালু ✓' : 'Keep-Warm বন্ধ') + '</span>' +
      '</div>' +
      '<div class="neo-inset" style="margin-bottom:10px;padding:10px;">' +
        '<div class="row-between" style="font-size:12.5px;margin-bottom:5px;"><span>ScriptProperties স্টোরেজ</span><strong>' + FS.toBn(h.props_kb || 0) + ' KB / ' + FS.toBn(h.props_limit_kb || 500) + ' KB (' + FS.toBn(pct) + '%)</strong></div>' +
        '<div class="neo-prog-track"><div class="neo-prog-fill" style="width:' + pct + '%;' + (pct > 75 ? 'background:var(--danger-grad);' : '') + '"></div></div>' +
      '</div>' +
      '<button id="btn-sa-keepwarm" class="btn btn-sm ' + (h.keep_warm_active ? 'btn-danger' : 'btn-green') + '" style="width:100%;">' +
        (h.keep_warm_active ? 'Keep-Warm (১০ মিনিট) বন্ধ করুন' : '১-ট্যাপ Keep-Warm চালু করুন (সার্ভার ফাস্ট রাখুন ✓)') +
      '</button>' +
    '</div>';
  }

  FS._AppAdminExt = {
    presenceBadgeHtml: presenceBadgeHtml,
    openSomityUsersModal: openSomityUsersModal,
    openSomityMetaModal: openSomityMetaModal,
    renderGlobalUsersTab: renderGlobalUsersTab,
    renderServerHealthHtml: renderServerHealthHtml
  };
})(window);
