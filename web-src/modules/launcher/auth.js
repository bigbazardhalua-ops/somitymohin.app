(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  FS._LauncherAuthParts = {
    renderAuth: function() {
      var el = document.getElementById('view-auth');
      el.innerHTML =
        '<div style="text-align:center;margin:22px 0 18px;">' +
          '<img src="./icon-192.png" width="78" height="78" style="border-radius:22px;box-shadow:var(--shadow-out);" alt="লোগো" />' +
          '<h1 style="margin:12px 0 3px;font-size:22px;">ফ্রেন্ডস সমবায় সমিতি</h1>' +
          '<div class="muted">নিরাপদ সমবায় সমিতি হিসাব, নীতিমালা ও চ্যাট</div>' +
        '</div>' +
        '<div class="neo-card">' +
          '<div class="seg-tabs">' +
            '<button class="seg-tab active" data-auth-tab="login">লগইন</button>' +
            '<button class="seg-tab" data-auth-tab="register">নতুন অ্যাকাউন্ট</button>' +
            '<button class="seg-tab" data-auth-tab="forgot">PIN ভুলে গেছি</button>' +
          '</div>' +
          '<div id="auth-form-slot"></div>' +
        '</div>' +
        '<div style="text-align:center;margin-top:14px;">' +
          '<button id="btn-auth-help" class="btn btn-sm">সাহায্য ও লগইন গাইড</button>' +
        '</div>';

      function showTab(tab) {
        el.querySelectorAll('[data-auth-tab]').forEach(function(b) {
          b.classList.toggle('active', b.getAttribute('data-auth-tab') === tab);
        });
        var slot = document.getElementById('auth-form-slot');
        if (tab === 'login') {
          slot.innerHTML =
            '<label class="field-lbl">মোবাইল নম্বর</label>' +
            '<input id="au-phone" class="neo-input" type="tel" placeholder="01XXXXXXXXX" />' +
            '<label class="field-lbl">PIN / পাসওয়ার্ড</label>' +
            '<input id="au-pin" class="neo-input" type="password" placeholder="কমপক্ষে ৪ ডিজিট" />' +
            '<button id="btn-do-login" class="btn btn-coral" style="width:100%;margin-top:16px;">লগইন করুন</button>';
          document.getElementById('btn-do-login').onclick = async function() {
            var btn = document.getElementById('btn-do-login');
            btn.disabled = true; btn.textContent = 'যাচাই হচ্ছে...';
            var res = await FS.Auth.login(document.getElementById('au-phone').value, document.getElementById('au-pin').value);
            btn.disabled = false; btn.textContent = 'লগইন করুন';
            if (!res.ok) return FS.UI.toast(res.error || 'লগইন ব্যর্থ হয়েছে');
            FS.UI.toast(res.offline_unlock ? 'অফলাইন PIN আনলক সফল' : 'স্বাগতম, ' + res.user.name);
            FS.App.afterAuth();
          };
        } else if (tab === 'register') {
          slot.innerHTML =
            '<label class="field-lbl">আপনার পূর্ণ নাম</label>' +
            '<input id="rg-name" class="neo-input" placeholder="যেমন: মো. করিম উদ্দিন" />' +
            '<label class="field-lbl">মোবাইল নম্বর</label>' +
            '<input id="rg-phone" class="neo-input" type="tel" placeholder="01XXXXXXXXX" />' +
            '<label class="field-lbl">গোপন PIN / পাসওয়ার্ড (কমপক্ষে ৪ ডিজিট)</label>' +
            '<input id="rg-pin" class="neo-input" type="password" placeholder="****" />' +
            '<label class="field-lbl">রিকভারি উত্তর (PIN হারালে রিসেট করতে লাগবে — যেমন: জন্মস্থান)</label>' +
            '<input id="rg-rec" class="neo-input" placeholder="যেমন: কুমিল্লা" />' +
            '<label class="field-lbl">সমিতির ইনভাইট কোড (থাকলে দিন — ঐচ্ছিক)</label>' +
            '<input id="rg-invite" class="neo-input" placeholder="যেমন: FS-3680 (না থাকলে খালি রাখুন)" />' +
            '<button id="btn-do-reg" class="btn btn-gold" style="width:100%;margin-top:16px;">নতুন অ্যাকাউন্ট খুলুন</button>';
          document.getElementById('btn-do-reg').onclick = async function() {
            var btn = document.getElementById('btn-do-reg');
            btn.disabled = true; btn.textContent = 'তৈরি হচ্ছে...';
            var invVal = document.getElementById('rg-invite').value.trim().toUpperCase();
            var res = await FS.Auth.register(
              document.getElementById('rg-name').value,
              document.getElementById('rg-phone').value,
              document.getElementById('rg-pin').value,
              document.getElementById('rg-rec').value,
              invVal
            );
            btn.disabled = false; btn.textContent = 'নতুন অ্যাকাউন্ট খুলুন';
            if (!res.ok) return FS.UI.toast(res.error || 'রেজিস্ট্রেশন ব্যর্থ');
            var extra = res.linked_somities ? ' (' + FS.toBn(res.linked_somities) + 'টি সমিতি অটো যুক্ত!)' : '';
            if (res.invite_join) {
              if (res.invite_join.ok) {
                extra += ' • "' + (res.invite_join.somity_name || 'সমিতি') + '"-এ আবেদন পাঠানো হয়েছে ✓';
              } else {
                extra += ' • কোড মেলেনি (লঞ্চার থেকে পরে দিতে পারবেন)';
              }
            }
            FS.UI.toast('অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে!' + extra);
            FS.App.afterAuth();
          };
        } else {
          slot.innerHTML =
            '<div class="neo-inset muted" style="margin-bottom:8px;">সাইনআপের সময় দেওয়া রিকভারি উত্তর অথবা আপনার সমিতির এডমিনের দেওয়া ৬-ডিজিট রিসেট কোড দিয়ে নতুন PIN সেট করুন।</div>' +
            '<label class="field-lbl">মোবাইল নম্বর</label>' +
            '<input id="fg-phone" class="neo-input" type="tel" placeholder="01XXXXXXXXX" />' +
            '<label class="field-lbl">রিকভারি উত্তর (অথবা খালি রাখুন)</label>' +
            '<input id="fg-rec" class="neo-input" placeholder="যেমন: কুমিল্লা" />' +
            '<label class="field-lbl">অথবা এডমিন রিসেট কোড (৬ ডিজিট)</label>' +
            '<input id="fg-code" class="neo-input" type="number" placeholder="123456" />' +
            '<label class="field-lbl">নতুন PIN</label>' +
            '<input id="fg-pin" class="neo-input" type="password" placeholder="নতুন PIN দিন" />' +
            '<button id="btn-do-reset" class="btn btn-blue" style="width:100%;margin-top:16px;">PIN রিসেট করুন</button>';
          document.getElementById('btn-do-reset').onclick = async function() {
            var ph = document.getElementById('fg-phone').value;
            var newPin = document.getElementById('fg-pin').value;
            var nh = await FS.Auth.hashPin(ph, newPin);
            var res = await FS.Api.call('reset_pin_confirm', {
              phone: ph,
              recovery_answer: document.getElementById('fg-rec').value,
              reset_code: document.getElementById('fg-code').value,
              new_pin: newPin,
              new_pin_hash: nh
            });
            FS.UI.toast(res.ok ? (res.message || 'রিসেট সফল') : (res.error || 'রিসেট ব্যর্থ'));
            if (res.ok) showTab('login');
          };
        }
      }

      el.querySelectorAll('[data-auth-tab]').forEach(function(b) {
        b.onclick = function() { showTab(b.getAttribute('data-auth-tab')); };
      });

      if (document.getElementById('btn-auth-help')) {
        document.getElementById('btn-auth-help').onclick = FS.Launcher.openLoginHelpModal;
      }
      showTab('login');
    },

    openLoginHelpModal: function() {
      FS.UI.openModal('লগইন সাহায্য ও নির্দেশিকা',
        '<div class="neo-inset" style="margin-bottom:9px;font-size:12.5px;">' +
          '<strong>১. অ্যাডমিন অ্যাকাউন্ট তৈরি করে দিলে:</strong>' +
          '<div class="muted" style="margin-top:3px;">আপনার মোবাইল নম্বর ও অ্যাডমিনের দেওয়া অস্থায়ী PIN দিয়ে লগইন করুন। প্রথম লগইনেই অ্যাপ আপনাকে নতুন গোপন PIN সেট করতে বলবে।</div>' +
        '</div>' +
        '<div class="neo-inset" style="margin-bottom:9px;font-size:12.5px;">' +
          '<strong>২. PIN ভুলে গেলে কী করবেন?</strong>' +
          '<div class="muted" style="margin-top:3px;">"PIN ভুলে গেছি" ট্যাবে গিয়ে আপনার রিকভারি উত্তর অথবা আপনার সমিতির অ্যাডমিনের কাছ থেকে নেওয়া ৬-ডিজিটের রিসেট কোড দিয়ে নতুন PIN সেট করুন।</div>' +
        '</div>' +
        '<div class="neo-inset" style="font-size:12.5px;">' +
          '<strong>৩. নম্বর হারিয়ে গেলে বা লগইন সমস্যায়:</strong>' +
          '<div class="muted" style="margin-top:3px;">আপনার সমিতির সভাপতি/ক্যাশিয়ারের সাথে যোগাযোগ করুন। লগইন করার পর অ্যাকাউন্ট মেনু থেকে "নিরাপদ মোবাইল নম্বর পরিবর্তন" আবেদনও করতে পারবেন।</div>' +
        '</div>' +
        (function() {
          var tUrl = (FS.Auth && FS.Auth.getAppConfig && FS.Auth.getAppConfig().tutorial_video_url) || '';
          return tUrl ? '<button id="btn-lh-video" class="btn btn-blue" style="width:100%;margin-top:12px;">ভিডিও টিউটোরিয়াল দেখুন (২-৩ মি.) ↗</button>' : '';
        })(),
        function() {
          if (document.getElementById('btn-lh-video')) {
            document.getElementById('btn-lh-video').onclick = function() {
              var u = FS.Auth.getAppConfig().tutorial_video_url;
              if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(u);
              else window.open(u, '_blank');
            };
          }
        }
      );
    },

    openOnboardingGuideModal: function() {
      var slides = [
        {
          badge: 'ধাপ ১ / ৩',
          title: 'স্বচ্ছ হিসাব ও নিরাপদ প্রাইভেসি',
          desc: 'হোম পেজে এক নজরে সমিতির মোট তহবিল, ৪ ওয়ালেট (নগদ, বিকাশ, নগদ অ্যাপ, ব্যাংক), মোট বিনিয়োগ ও নিট মুনাফা দেখুন — আপনার ব্যক্তিগত সঞ্চয় ও ঋণ থাকবে সম্পূর্ণ গোপন ও নিরাপদ।'
        },
        {
          badge: 'ধাপ ২ / ৩',
          title: '১-ট্যাপ কিস্তি পেমেন্ট ও ডিজিটাল পাসবই',
          desc: 'কিস্তি পাঠিয়ে "আমি কিস্তি পাঠিয়েছি" বাটনে TrxID ও স্ক্রিনশট জমা দিন। অ্যাডমিন অনুমোদন করলেই আপনার ডিজিটাল পাসবই, PDF রসিদ ও পরিশোধিত মাস অটো আপডেট হবে।'
        },
        {
          badge: 'ধাপ ৩ / ৩',
          title: 'ঋণ আবেদন, চ্যাট ও ফিঙ্গারপ্রিন্ট লক',
          desc: '"হিসাব → আমার ঋণ" থেকে জামিনদারসহ ঋণের আবেদন করুন, নিরাপদ গ্রুপ/ব্যক্তিগত চ্যাট ব্যবহার করুন এবং অ্যাকাউন্ট মেনু থেকে ডিভাইস ফিঙ্গারপ্রিন্ট লক চালু রাখুন।'
        }
      ];
      var idx = 0;
      function paintSlide() {
        var sl = slides[idx];
        var box = document.getElementById('ob-slide-box');
        if (!box) return;
        box.innerHTML =
          '<div style="text-align:center;padding:6px 4px;">' +
            '<span class="badge badge-coral">' + sl.badge + '</span>' +
            '<h3 style="margin:10px 0 8px;font-size:17px;">' + sl.title + '</h3>' +
            '<div class="neo-inset" style="font-size:13px;line-height:1.6;text-align:left;">' + sl.desc + '</div>' +
            '<div class="row-gap" style="justify-content:center;margin-top:12px;">' +
              slides.map(function(_, i) {
                return '<span style="width:10px;height:10px;border-radius:50%;display:inline-block;background:' + (i === idx ? 'var(--accent)' : 'rgba(148,163,184,0.4)') + ';"></span>';
              }).join('') +
            '</div>' +
            '<div class="grid-2" style="gap:8px;margin-top:14px;">' +
              (idx > 0
                ? '<button id="btn-ob-prev" class="btn btn-sm">← পেছনে</button>'
                : '<button id="btn-ob-skip" class="btn btn-sm">এড়িয়ে যান</button>') +
              (idx < slides.length - 1
                ? '<button id="btn-ob-next" class="btn btn-sm btn-coral">পরবর্তী →</button>'
                : '<button id="btn-ob-done" class="btn btn-sm btn-green">শুরু করুন ✓</button>') +
            '</div>' +
          '</div>';
        if (document.getElementById('btn-ob-prev')) document.getElementById('btn-ob-prev').onclick = function() { idx--; paintSlide(); };
        if (document.getElementById('btn-ob-next')) document.getElementById('btn-ob-next').onclick = function() { idx++; paintSlide(); };
        if (document.getElementById('btn-ob-skip')) document.getElementById('btn-ob-skip').onclick = function() { FS.Store.setGlobal('onboarding_seen_v1', true); if (FS.Auth && FS.Auth.syncCloudPrefs) FS.Auth.syncCloudPrefs({ onboarding_seen_v1: true }); FS.UI.closeModal(); };
        if (document.getElementById('btn-ob-done')) document.getElementById('btn-ob-done').onclick = function() { FS.Store.setGlobal('onboarding_seen_v1', true); if (FS.Auth && FS.Auth.syncCloudPrefs) FS.Auth.syncCloudPrefs({ onboarding_seen_v1: true }); FS.UI.closeModal(); };
      }
      FS.UI.openModal('ফ্রেন্ডস সমবায় সমিতি — দ্রুত গাইড', '<div id="ob-slide-box"></div>', paintSlide);
    },

    openServerConfigModal: function() {
      var cur = FS.getApiUrl();
      FS.UI.openModal('ক্লাউড সার্ভার সেটআপ (GAS URL)',
        '<div class="muted" style="margin-bottom:10px;">Google Apps Script ডিপ্লয় করা Web App URL দিলে সব সদস্যের সাথে লাইভ সিঙ্ক, ৫০ms Zero-API পিং ও Google Drive ব্যাকআপ চালু হবে। খালি রাখলে ফোনের লোকাল অফলাইন মোডে চলবে।</div>' +
        '<label class="field-lbl">GAS Web App URL</label>' +
        '<input id="cfg-gas-url" class="neo-input" value="' + FS.esc(cur) + '" placeholder="https://script.google.com/macros/s/.../exec" />' +
        '<div id="cfg-test-res" class="muted" style="margin-top:8px;"></div>' +
        '<div class="grid-2" style="margin-top:12px;">' +
          '<button id="btn-test-gas" class="btn btn-blue">সংযোগ টেস্ট</button>' +
          '<button id="btn-save-gas" class="btn btn-coral">সেভ করুন</button>' +
        '</div>' +
        '<div class="grid-2" style="margin-top:10px;">' +
          '<button id="btn-default-gas" class="btn btn-sm btn-green">ডিফল্ট লাইভ সার্ভার</button>' +
          '<button id="btn-clear-gas" class="btn btn-sm">লোকাল অফলাইন মোড</button>' +
        '</div>',
        function() {
          document.getElementById('btn-test-gas').onclick = async function() {
            var out = document.getElementById('cfg-test-res');
            out.textContent = 'সার্ভার চেক করা হচ্ছে...';
            var r = await FS.Api.testCloudUrl(document.getElementById('cfg-gas-url').value);
            out.innerHTML = r.ok
              ? '<span class="badge badge-green">সংযোগ সফল ✓ (DB Configured: ' + (r.configured ? 'হ্যাঁ' : 'না — setupMasterDatabase রান করুন') + ')</span>'
              : '<span class="badge badge-coral">' + FS.esc(r.error || 'ব্যর্থ') + '</span>';
          };
          document.getElementById('btn-save-gas').onclick = function() {
            FS.setApiUrl(document.getElementById('cfg-gas-url').value);
            FS.UI.closeModal();
            FS.UI.toast('সার্ভার কনফিগ সেভ হয়েছে');
            FS.App.route();
          };
          document.getElementById('btn-default-gas').onclick = function() {
            FS.setApiUrl(FS.DEFAULT_API_URL);
            FS.UI.closeModal();
            FS.UI.toast('ডিফল্ট লাইভ সার্ভার সেট হয়েছে');
            FS.App.route();
          };
          document.getElementById('btn-clear-gas').onclick = function() {
            FS.setApiUrl('__LOCAL__');
            FS.UI.closeModal();
            FS.UI.toast('লোকাল অফলাইন মোড চালু');
            FS.App.route();
          };
        }
      );
    },

    renderPendingInvitesHtml: function(invites) {
      var arr = Array.isArray(invites) ? invites : [];
      if (!arr.length) return '';
      return arr.map(function(inv) {
        return '<div class="glass-card" style="border-left:4px solid var(--accent-green);padding:12px 14px;margin-bottom:12px;">' +
          '<div class="row-between"><span class="badge badge-green">নতুন সমিতির আমন্ত্রণ</span><span class="muted">' + FS.formatDateBn(inv.created_at) + '</span></div>' +
          '<div style="font-weight:700;font-size:15px;margin-top:6px;">"' + FS.esc(inv.somity_name) + '"-এ যোগদানের আমন্ত্রণ</div>' +
          '<div class="muted" style="margin-top:3px;">অ্যাডমিন: ' + FS.esc(inv.invited_by_name || 'অ্যাডমিন') + ' • রোল: ' + FS.esc(FS.ROLE_LABELS[inv.role] || inv.role) + ' • শেয়ার: ' + FS.toBn(inv.shares || 1) + '</div>' +
          '<div class="grid-2" style="gap:8px;margin-top:10px;">' +
            '<button class="btn btn-sm btn-green" data-inv-act="accept" data-inv-id="' + FS.esc(inv.invite_id) + '">অনুমোদন (যোগ দিন) ✓</button>' +
            '<button class="btn btn-sm btn-danger" data-inv-act="decline" data-inv-id="' + FS.esc(inv.invite_id) + '">বাতিল</button>' +
          '</div>' +
        '</div>';
      }).join('');
    },

    bindPendingInviteButtons: function(rootEl, onDone) {
      if (!rootEl) return;
      rootEl.querySelectorAll('[data-inv-act]').forEach(function(btn) {
        btn.onclick = async function() {
          var dec = btn.getAttribute('data-inv-act');
          var id = btn.getAttribute('data-inv-id');
          btn.disabled = true;
          var res = await FS.Api.call('member_invite_respond', { invite_id: id, decision: dec });
          if (!res.ok) {
            btn.disabled = false;
            return FS.UI.toast(res.error || 'প্রক্রিয়াকরণ ব্যর্থ');
          }
          var s = FS.Auth.getSession();
          if (s) {
            if (Array.isArray(res.somities)) s.somities = res.somities;
            if (Array.isArray(res.pending_invites)) s.pending_invites = res.pending_invites;
            FS.Auth.saveSession(s);
          }
          FS.UI.toast(res.message || (dec === 'accept' ? 'সমিতিতে যুক্ত হয়েছেন ✓' : 'আমন্ত্রণ বাতিল হয়েছে'));
          if (typeof onDone === 'function') onDone(res, dec);
        };
      });
    },

    openAccountModal: function() {
      var session = FS.Auth.getSession();
      if (!session || !session.user) return;
      var isSaAcc = FS.Auth.isAppAdmin();
      var accList = session.somities || [];
      var accFlags = (FS.Auth.getAppConfig().feature_flags) || {};
      var accAllowCreate = isSaAcc || accFlags.allow_somity_create !== false;
      var accOwned = accList.filter(function(x) { return x.role === 'owner'; }).length;
      var accQuota = session.somity_quota || { owned: accOwned, allowed: 1, can_create: accOwned < 1, pending_request: null, last_rejected: null };
      var extraSomityHtml = (!isSaAcc && accList.length > 0 && accAllowCreate)
        ? ('<div class="neo-inset" style="margin-top:12px;">' +
            '<div class="row-between">' +
              '<div><strong>অতিরিক্ত সমিতি</strong><div class="muted" style="font-size:11.5px;">' + (accQuota.can_create ? 'নতুন সমিতি খোলার অনুমতি চালু আছে' : (accQuota.pending_request ? 'আবেদন অনুমোদনের অপেক্ষায়' : 'নতুন আরেকটি সমিতি খুলতে অনুমতি নিন')) + '</div></div>' +
              (accQuota.can_create
                ? '<button id="btn-acc-create-som" class="btn btn-sm btn-coral">সমিতি খুলুন</button>'
                : '<button id="btn-acc-req-qta" class="btn btn-sm btn-blue">' + (accQuota.pending_request ? 'স্ট্যাটাস' : 'অনুমতি চান') + '</button>') +
            '</div>' +
          '</div>')
        : '';
      FS.UI.openModal('অ্যাকাউন্ট ও নিরাপত্তা',
        '<div class="neo-inset" style="margin-bottom:12px;">' +
          '<div style="font-weight:700;font-size:15px;">' + FS.esc(session.user.name) + '</div>' +
          '<div class="muted">মোবাইল: ' + FS.toBn(session.user.phone) + ' • আইডি: ' + FS.esc(session.user.user_id) + '</div>' +
        '</div>' +
        '<label class="field-lbl">বর্তমান PIN</label><input id="cp-old" type="password" class="neo-input" />' +
        '<label class="field-lbl">নতুন PIN (কমপক্ষে ৪ ডিজিট)</label><input id="cp-new" type="password" class="neo-input" />' +
        '<button id="btn-cp-save" class="btn btn-gold" style="width:100%;margin-top:12px;">PIN পরিবর্তন করুন</button>' +
        '<div class="neo-inset" style="margin-top:12px;">' +
          '<div class="row-between">' +
            '<div><strong>নিরাপদ মোবাইল নম্বর পরিবর্তন</strong><div class="muted" style="font-size:11.5px;">' +
              (session.phone_change_status && session.phone_change_status.status === 'pending'
                ? ('পেন্ডিং: ' + FS.toBn(session.phone_change_status.new_phone) + ' (অ্যাডমিন অনুমোদনের অপেক্ষায়)')
                : 'সঞ্চয় ও সব সমিতি অক্ষুণ্ণ রেখে নতুন নম্বরে ট্রান্সফার করুন') +
            '</div></div>' +
            '<button id="btn-ph-mig-open" class="btn btn-sm btn-blue">' + (session.phone_change_status && session.phone_change_status.status === 'pending' ? 'স্ট্যাটাস' : 'আবেদন') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="neo-inset" style="margin-top:12px;">' +
          '<div class="row-between" style="margin-bottom:6px;"><strong>ডিভাইস ফিঙ্গারপ্রিন্ট / স্ক্রিন লক</strong>' +
            '<span class="badge ' + (FS.AppLock && FS.AppLock.isBiometricEnabled() ? 'badge-green' : '') + '">' + (FS.AppLock && FS.AppLock.isBiometricEnabled() ? 'চালু ✓' : 'বন্ধ') + '</span></div>' +
          '<div class="row-between">' +
            '<div class="muted" style="font-size:11.5px;">ফোনের নিজস্ব ফিঙ্গারপ্রিন্ট বা স্ক্রিন লক দিয়ে অ্যাপ সুরক্ষিত রাখুন</div>' +
            '<button id="btn-bio-toggle" class="btn btn-sm ' + (FS.AppLock && FS.AppLock.isBiometricEnabled() ? 'btn-danger' : 'btn-green') + '">' + (FS.AppLock && FS.AppLock.isBiometricEnabled() ? 'বন্ধ' : 'চালু করুন') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="neo-inset" style="margin-top:12px;">' +
          '<div class="row-between" style="margin-bottom:6px;"><strong>৪-ডিজিট কুইক অ্যাপ লক</strong>' +
            '<span class="badge ' + (FS.AppLock && FS.AppLock.hasPinEnabled() ? 'badge-green' : '') + '">' + (FS.AppLock && FS.AppLock.hasPinEnabled() ? 'চালু ✓' : 'বন্ধ') + '</span></div>' +
          '<div class="row-gap" style="flex-wrap:nowrap;">' +
            '<input id="al-set-pin" type="password" inputmode="numeric" maxlength="4" class="neo-input" placeholder="৪ ডিজিট PIN" />' +
            '<button id="btn-al-save" class="btn btn-sm btn-blue">' + (FS.AppLock && FS.AppLock.hasPinEnabled() ? 'বদলান' : 'চালু') + '</button>' +
            (FS.AppLock && FS.AppLock.hasPinEnabled() ? '<button id="btn-al-off" class="btn btn-sm btn-danger">বন্ধ</button>' : '') +
          '</div>' +
        '</div>' +
        '<div class="neo-inset" style="margin-top:12px;">' +
          '<div class="row-between">' +
            '<div><strong>বাংলা ভয়েস নোটিফিকেশন</strong><div class="muted" style="font-size:11.5px;">অ্যাডমিন রিকোয়েস্টে ১ বার বলবে (রাত ১২–সকাল ৬ বন্ধ)</div></div>' +
            '<button id="btn-voice-toggle" class="btn btn-sm ' + (FS.Store.getGlobal('voice_notif_enabled', true) !== false ? 'btn-green' : '') + '">' + (FS.Store.getGlobal('voice_notif_enabled', true) !== false ? 'চালু ✓' : 'বন্ধ') + '</button>' +
          '</div>' +
          '<div class="grid-2" style="gap:8px;margin-top:8px;">' +
            '<button id="btn-voice-test" class="btn btn-sm btn-blue">ভয়েস টেস্ট করুন</button>' +
            '<button id="btn-bat-opt" class="btn btn-sm">' + (global.FriendsBridge && typeof global.FriendsBridge.isBatteryOptIgnored === 'function' && global.FriendsBridge.isBatteryOptIgnored() ? 'ব্যাটারি সেভার মুক্ত ✓' : 'ব্যাটারি পারমিশন') + '</button>' +
          '</div>' +
        '</div>' +
        (FS.ErrorLog && FS.ErrorLog.list().some(function(e) { return e && !e.reported; })
          ? '<button id="btn-err-report" class="btn btn-sm" style="width:100%;margin-top:10px;">টেকনিক্যাল এরর রিপোর্ট পাঠান</button>'
          : '') +
        '<button id="btn-acc-guide" class="btn btn-sm btn-gold" style="width:100%;margin-top:10px;">অ্যাপ ব্যবহারের দ্রুত গাইড (৩ ধাপ)</button>' +
        ((FS.Auth.getAppConfig().tutorial_video_url) ? '<button id="btn-acc-video" class="btn btn-sm btn-blue" style="width:100%;margin-top:8px;">ভিডিও টিউটোরিয়াল দেখুন (২-৩ মি.) ↗</button>' : '') +
        extraSomityHtml +
        '<button id="btn-acc-out" class="btn btn-danger" style="width:100%;margin-top:12px;">নিরাপদ লগআউট</button>',
        function() {
          document.getElementById('btn-cp-save').onclick = async function() {
            var res = await FS.Auth.changePin(document.getElementById('cp-old').value, document.getElementById('cp-new').value);
            FS.UI.toast(res.ok ? res.message : (res.error || 'ব্যর্থ'));
            if (res.ok) FS.UI.closeModal();
          };
          if (document.getElementById('btn-ph-mig-open')) {
            document.getElementById('btn-ph-mig-open').onclick = function() {
              FS.UI.closeModal();
              FS.Launcher.openPhoneMigrationModal();
            };
          }
          if (document.getElementById('btn-al-save')) {
            document.getElementById('btn-al-save').onclick = async function() {
              var r = await FS.AppLock.enable(document.getElementById('al-set-pin').value);
              FS.UI.toast(r.ok ? '৪-ডিজিট কুইক অ্যাপ লক চালু হয়েছে ✓' : (r.error || 'ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.Launcher.openAccountModal(); }
            };
          }
          if (document.getElementById('btn-bio-toggle')) {
            document.getElementById('btn-bio-toggle').onclick = function() {
              if (!FS.AppLock) return;
              if (FS.AppLock.isBiometricEnabled()) {
                FS.AppLock.setBiometricEnabled(false);
                FS.UI.toast('ডিভাইস ফিঙ্গারপ্রিন্ট লক বন্ধ করা হয়েছে');
                FS.UI.closeModal();
                FS.Launcher.openAccountModal();
                return;
              }
              if (!FS.AppLock.isBiometricSupported()) {
                return FS.UI.toast('ফোনের সেটিংসে আগে ফিঙ্গারপ্রিন্ট বা স্ক্রিন লক সেট করুন');
              }
              FS.AppLock.requestBiometricAuth('ফিঙ্গারপ্রিন্ট লক চালু করুন', 'নিশ্চিত করতে আপনার ফিঙ্গারপ্রিন্ট দিন', function(ok, msg) {
                if (!ok) return FS.UI.toast(msg || 'যাচাই ব্যর্থ হয়েছে');
                FS.AppLock.setBiometricEnabled(true);
                FS.UI.toast('ডিভাইস ফিঙ্গারপ্রিন্ট লক চালু হয়েছে ✓');
                FS.UI.closeModal();
                FS.Launcher.openAccountModal();
              });
            };
          }
          if (document.getElementById('btn-al-off')) {
            document.getElementById('btn-al-off').onclick = function() {
              FS.AppLock.disablePinOnly();
              FS.UI.toast('৪-ডিজিট PIN লক বন্ধ করা হয়েছে');
              FS.UI.closeModal();
              FS.Launcher.openAccountModal();
            };
          }
          if (document.getElementById('btn-voice-test')) {
            document.getElementById('btn-voice-test').onclick = function() {
              if (global.FriendsBridge && typeof global.FriendsBridge.testVoiceNotification === 'function') {
                global.FriendsBridge.testVoiceNotification();
                FS.UI.toast('বাংলা ভয়েস টেস্ট বাজানো হচ্ছে...');
              } else {
                FS.UI.toast('অ্যান্ড্রয়েড অ্যাপে বাংলা ভয়েস টেস্ট কাজ করবে');
              }
            };
          }
          if (document.getElementById('btn-bat-opt')) {
            document.getElementById('btn-bat-opt').onclick = function() {
              if (global.FriendsBridge && typeof global.FriendsBridge.isBatteryOptIgnored === 'function' && global.FriendsBridge.isBatteryOptIgnored()) {
                return FS.UI.toast('ব্যাকগ্রাউন্ড নোটিফিকেশনের জন্য ব্যাটারি পারমিশন ইতিমধ্যেই চালু আছে ✓');
              }
              if (global.FriendsBridge && typeof global.FriendsBridge.requestIgnoreBatteryOpt === 'function') {
                global.FriendsBridge.requestIgnoreBatteryOpt();
              } else {
                FS.UI.toast('অ্যান্ড্রয়েড অ্যাপে ব্যাটারি পারমিশন সেট করুন');
              }
            };
          }
          if (document.getElementById('btn-err-report')) {
            document.getElementById('btn-err-report').onclick = async function() {
              var r = await FS.ErrorLog.reportPending();
              FS.UI.toast(r.ok ? (r.message || 'রিপোর্ট পাঠানো হয়েছে ✓') : (r.error || 'পাঠাতে ব্যর্থ'));
              if (r.ok) { FS.UI.closeModal(); FS.Launcher.openAccountModal(); }
            };
          }
          if (document.getElementById('btn-voice-toggle')) {
            document.getElementById('btn-voice-toggle').onclick = function() {
              var nextV = !(FS.Store.getGlobal('voice_notif_enabled', true) !== false);
              FS.Store.setGlobal('voice_notif_enabled', nextV);
              if (FS.Auth && FS.Auth.syncCloudPrefs) FS.Auth.syncCloudPrefs({ voice_notif_enabled: nextV });
              if (global.FriendsBridge && typeof global.FriendsBridge.setVoiceNotifEnabled === 'function') {
                global.FriendsBridge.setVoiceNotifEnabled(nextV);
              }
              FS.UI.toast(nextV ? 'বাংলা ভয়েস নোটিফিকেশন চালু হয়েছে ✓' : 'বাংলা ভয়েস নোটিফিকেশন বন্ধ করা হয়েছে');
              FS.UI.closeModal();
              FS.Launcher.openAccountModal();
            };
          }
          if (document.getElementById('btn-acc-guide')) {
            document.getElementById('btn-acc-guide').onclick = function() {
              FS.UI.closeModal();
              FS.Launcher.openOnboardingGuideModal();
            };
          }
          if (document.getElementById('btn-acc-video')) {
            document.getElementById('btn-acc-video').onclick = function() {
              var u = FS.Auth.getAppConfig().tutorial_video_url;
              if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(u);
              else window.open(u, '_blank');
            };
          }
          if (document.getElementById('btn-acc-create-som')) {
            document.getElementById('btn-acc-create-som').onclick = function() {
              FS.UI.closeModal();
              FS.Launcher.openCreateWizard();
            };
          }
          if (document.getElementById('btn-acc-req-qta')) {
            document.getElementById('btn-acc-req-qta').onclick = function() {
              FS.UI.closeModal();
              FS.Launcher.openQuotaRequestModal(accQuota);
            };
          }
          document.getElementById('btn-acc-out').onclick = function() {
            var pendCnt = (FS.Sync && typeof FS.Sync.getAllPendingCount === 'function') ? FS.Sync.getAllPendingCount(session.user.user_id) : 0;
            var pendWarnHtml = pendCnt > 0
              ? '<div class="neo-inset" style="margin-bottom:10px;border-left:4px solid var(--accent);font-size:12.5px;"><strong>সতর্কতা: ' + FS.toBn(pendCnt) + 'টি অফলাইন এন্ট্রি এখনো সিঙ্ক হয়নি!</strong><div class="muted" style="margin-top:3px;">লগআউটের আগে এগুলো ক্লাউডে সিঙ্ক হবে যাতে কোনো হিসাব না হারায়।</div></div>'
              : '<div class="neo-inset" style="margin-bottom:12px;">আপনার সব হিসাব ও সেটিংস ক্লাউডে সংরক্ষিত আছে — আবার লগইন করলেই সব ফিরে পাবেন। চাইলে অতিরিক্ত ব্যাকআপ নিয়ে লগআউট করতে পারেন।</div>';
            FS.UI.openModal('নিরাপদ লগআউট ও সিঙ্ক',
              pendWarnHtml +
              '<button id="btn-lo-bk" class="btn btn-green" style="width:100%;margin-bottom:8px;">সিঙ্ক ও ব্যাকআপ সেভ করে লগআউট ✓</button>' +
              '<button id="btn-lo-now" class="btn btn-danger" style="width:100%;">' + (pendCnt > 0 ? 'আগে সিঙ্ক করে লগআউট করুন' : 'সরাসরি লগআউট করুন') + '</button>',
              function() {
                async function finishLogout(withBackup) {
                  var b1 = document.getElementById('btn-lo-bk');
                  var b2 = document.getElementById('btn-lo-now');
                  if (b1) b1.disabled = true;
                  if (b2) b2.disabled = true;
                  if (FS.Sync && typeof FS.Sync.flushAllPending === 'function') {
                    FS.UI.toast('অফলাইন ডেটা ক্লাউডে সিঙ্ক হচ্ছে...');
                    var fl = await FS.Sync.flushAllPending(session.user.user_id);
                    if (fl && fl.remaining > 0) {
                      if (b1) b1.disabled = false;
                      if (b2) b2.disabled = false;
                      FS.UI.confirmModal('অফলাইন এন্ট্রি সিঙ্ক হয়নি!',
                        'ইন্টারনেট না থাকায় ' + FS.toBn(fl.remaining) + 'টি এন্ট্রি এখনো সার্ভারে যায়নি। তবুও লগআউট করলে এই ডিভাইস ক্লিয়ার হলে এগুলো হারাতে পারে। তবুও লগআউট করবেন?',
                        'তবুও লগআউট করুন',
                        async function() {
                          FS.UI.closeModal();
                          await FS.Auth.logout(true);
                          FS.App.activeSomityId = null;
                          FS.App.route();
                        }, true
                      );
                      return;
                    }
                  }
                  if (withBackup) {
                    var sid = FS.App.activeSomityId || (session.somities && session.somities[0] && session.somities[0].somity_id);
                    if (sid) {
                      var st = FS.Store.getSomityState(session.user.user_id, sid);
                      FS.Sync.saveLocalSnapshot(session.user.user_id, sid, st, 'লগআউট পূর্ববর্তী সেফটি ব্যাকআপ');
                      try { await FS.Api.call('backup_create', { somity_id: sid }); } catch (e) {}
                    }
                  }
                  FS.UI.closeModal();
                  await FS.Auth.logout(true);
                  FS.App.activeSomityId = null;
                  FS.App.route();
                  FS.UI.toast(withBackup ? 'সিঙ্ক ও ব্যাকআপ সংরক্ষণ করে লগআউট সম্পন্ন ✓' : 'নিরাপদ লগআউট সম্পন্ন ✓');
                }
                document.getElementById('btn-lo-bk').onclick = function() { finishLogout(true); };
                document.getElementById('btn-lo-now').onclick = function() { finishLogout(false); };
              }
            );
          };
        }
      );
    },

    openPhoneMigrationModal: function() {
      var s = FS.Auth.getSession();
      if (!s || !s.user) return;
      var st = s.phone_change_status;
      if (st && st.status === 'pending') {
        FS.UI.openModal('মোবাইল নম্বর পরিবর্তন (পেন্ডিং)',
          '<div class="neo-inset" style="margin-bottom:10px;font-size:13px;">' +
            '<div class="row-between"><strong>স্ট্যাটাস</strong><span class="badge badge-blue">অ্যাপ অ্যাডমিন অনুমোদনের অপেক্ষায়</span></div>' +
            '<div class="muted" style="margin-top:6px;">বর্তমান নম্বর: ' + FS.toBn(st.old_phone) + '</div>' +
            '<div class="muted">নতুন নম্বর: <strong>' + FS.toBn(st.new_phone) + '</strong></div>' +
            '<div class="muted">কারণ: ' + FS.esc(st.reason || '-') + '</div>' +
          '</div>' +
          '<div class="muted">অ্যাপ অ্যাডমিন অনুমোদন দিলেই আপনার সব সমিতি ও পাসবই নতুন নম্বরে ট্রান্সফার হয়ে যাবে এবং আপনি নতুন নম্বর দিয়ে লগইন করতে পারবেন।</div>'
        );
        return;
      }
      var rejHtml = (st && st.status === 'rejected')
        ? '<div class="neo-inset" style="margin-bottom:10px;border-left:4px solid var(--accent);font-size:12px;"><strong>আগের আবেদন বাতিল হয়েছিল:</strong> ' + FS.esc(st.admin_note || 'সঠিক তথ্য দিয়ে পুনরায় আবেদন করুন') + '</div>'
        : '';
      FS.UI.openModal('নিরাপদ মোবাইল নম্বর পরিবর্তন',
        '<div class="neo-inset muted" style="margin-bottom:10px;font-size:12px;">সিম হারালে বা নম্বর বদলালে আপনার সব সমিতির সঞ্চয়, ঋণ ও পাসবই অক্ষুণ্ণ রেখেই নতুন নম্বরে অ্যাকাউন্ট মাইগ্রেট হবে।</div>' +
        rejHtml +
        '<label class="field-lbl">নতুন ১১-ডিজিট মোবাইল নম্বর *</label><input id="phm-new" type="tel" class="neo-input" placeholder="01XXXXXXXXX" />' +
        '<label class="field-lbl">আপনার বর্তমান গোপন PIN (যাচাইয়ের জন্য) *</label><input id="phm-pin" type="password" class="neo-input" placeholder="****" />' +
        '<label class="field-lbl">পরিবর্তনের কারণ *</label><input id="phm-reason" class="neo-input" placeholder="যেমন: পুরোনো সিম হারিয়ে গেছে" />' +
        '<button id="btn-phm-send" class="btn btn-coral" style="width:100%;margin-top:14px;">নম্বর পরিবর্তনের আবেদন পাঠান</button>',
        function() {
          document.getElementById('btn-phm-send').onclick = async function() {
            var b = document.getElementById('btn-phm-send');
            var curPinVal = document.getElementById('phm-pin').value.trim();
            var curPinH = await FS.Auth.hashPin(s.user.phone, curPinVal);
            b.disabled = true; b.textContent = 'পাঠানো হচ্ছে...';
            var r = await FS.Api.call('phone_change_request', {
              current_pin: curPinVal,
              current_pin_hash: curPinH,
              new_phone: document.getElementById('phm-new').value.trim(),
              reason: document.getElementById('phm-reason').value.trim()
            });
            b.disabled = false; b.textContent = 'নম্বর পরিবর্তনের আবেদন পাঠান';
            FS.UI.toast(r.ok ? r.message : (r.error || 'আবেদন ব্যর্থ'));
            if (r.ok) {
              if (r.phone_change_status) { s.phone_change_status = r.phone_change_status; FS.Auth.saveSession(s); }
              FS.UI.closeModal();
            }
          };
        }
      );
    }
  };
})(window);
