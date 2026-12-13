(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  function parseKyc(member) {
    var k = {};
    var nom = {};
    try { k = JSON.parse(String((member && member.kyc_json) || '{}')); } catch (e) {}
    try { nom = JSON.parse(String((member && member.nominee_json) || '{}')); } catch (e) {}
    return {
      nid: k.nid || '',
      father_name: k.father_name || '',
      dob: k.dob || '',
      profession: k.profession || '',
      address: k.address || (member && member.area) || '',
      nominee_name: k.nominee_name || nom.name || '',
      nominee_relation: k.nominee_relation || nom.relation || '',
      nominee_nid: k.nominee_nid || '',
      nominee_phone: k.nominee_phone || nom.phone || '',
      nominee_percent: k.nominee_percent !== undefined ? Number(k.nominee_percent) : 100,
      verified: !!k.verified
    };
  }

  function loadImg(src) {
    return new Promise(function(resolve) {
      if (!src) return resolve(null);
      var img = new Image();
      img.onload = function() { resolve(img); };
      img.onerror = function() { resolve(null); };
      img.src = src;
    });
  }

  FS.KycIdCard = {
    parseKyc: parseKyc,

    openKycModal: function(state, memberId) {
      var m = (state.members || []).find(function(x) { return x.member_id === memberId; });
      if (!m) return;
      var k = parseKyc(m);
      var isAdmin = ['owner', 'admin'].indexOf(state.role) !== -1;

      FS.UI.openModal('পূর্ণাঙ্গ KYC ও নমিনি — ' + m.name,
        '<div class="grid-2">' +
          '<div><label class="field-lbl">সদস্যের NID নম্বর</label><input id="ky-nid" class="neo-input" value="' + FS.esc(k.nid) + '" placeholder="জাতীয় পরিচয়পত্র নং" /></div>' +
          '<div><label class="field-lbl">জন্ম তারিখ</label><input id="ky-dob" type="date" class="neo-input" value="' + FS.esc(k.dob) + '" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">পিতা / স্বামীর নাম</label><input id="ky-father" class="neo-input" value="' + FS.esc(k.father_name) + '" /></div>' +
          '<div><label class="field-lbl">পেশা / কর্মস্থল</label><input id="ky-prof" class="neo-input" value="' + FS.esc(k.profession) + '" /></div>' +
        '</div>' +
        '<label class="field-lbl">পূর্ণ স্থায়ী ঠিকানা</label>' +
        '<input id="ky-addr" class="neo-input" value="' + FS.esc(k.address) + '" />' +
        '<hr style="border:none;border-top:1px solid rgba(148,163,184,0.25);margin:12px 0;" />' +
        '<div style="font-weight:700;margin-bottom:4px;">নমিনি (Nominee) তথ্য</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">নমিনির পূর্ণ নাম</label><input id="ky-nname" class="neo-input" value="' + FS.esc(k.nominee_name) + '" /></div>' +
          '<div><label class="field-lbl">সম্পর্ক</label><input id="ky-nrel" class="neo-input" value="' + FS.esc(k.nominee_relation) + '" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">নমিনির NID / জন্ম নিবন্ধন</label><input id="ky-nnid" class="neo-input" value="' + FS.esc(k.nominee_nid) + '" /></div>' +
          '<div><label class="field-lbl">নমিনির মোবাইল</label><input id="ky-nphone" type="tel" class="neo-input" value="' + FS.esc(k.nominee_phone) + '" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div><label class="field-lbl">নমিনির অংশ (%)</label><input id="ky-npct" type="number" min="0" max="100" class="neo-input" value="' + k.nominee_percent + '" /></div>' +
          (isAdmin ? '<div style="display:flex;align-items:flex-end;padding-bottom:8px;"><label class="row-gap" style="cursor:pointer;"><input type="checkbox" id="ky-ver" ' + (k.verified ? 'checked' : '') + ' /> <span>KYC ভেরিফায়েড ✓</span></label></div>' : '<div></div>') +
        '</div>' +
        '<button id="btn-ky-save" class="btn btn-coral" style="width:100%;margin-top:14px;">KYC তথ্য সংরক্ষণ করুন</button>',
        function() {
          document.getElementById('btn-ky-save').onclick = async function() {
            var verEl = document.getElementById('ky-ver');
            var r = await FS.Api.call('member_kyc_save', {
              somity_id: FS.App.activeSomityId,
              member_id: memberId,
              kyc: {
                nid: document.getElementById('ky-nid').value.trim(),
                dob: document.getElementById('ky-dob').value.trim(),
                father_name: document.getElementById('ky-father').value.trim(),
                profession: document.getElementById('ky-prof').value.trim(),
                address: document.getElementById('ky-addr').value.trim(),
                nominee_name: document.getElementById('ky-nname').value.trim(),
                nominee_relation: document.getElementById('ky-nrel').value.trim(),
                nominee_nid: document.getElementById('ky-nnid').value.trim(),
                nominee_phone: document.getElementById('ky-nphone').value.trim(),
                nominee_percent: Number(document.getElementById('ky-npct').value || 100),
                verified: verEl ? verEl.checked : false
              }
            });
            FS.UI.toast(r.ok ? r.message : (r.error || 'ব্যর্থ'));
            if (r.ok) { FS.UI.closeModal(); FS.App.refreshActive(true); }
          };
        }
      );
    },

    openKycDirectoryModal: function(state) {
      var active = (state.members || []).filter(function(m) { return m.status === 'active'; });
      var q = '';

      FS.UI.openModal('পূর্ণাঙ্গ KYC ও নমিনি ডিরেক্টরি (' + FS.toBn(active.length) + ')',
        '<input id="kyc-dir-q" class="neo-input" placeholder="নাম, NID বা নমিনি দিয়ে খুঁজুন..." style="margin-bottom:10px;" />' +
        '<div id="kyc-dir-list"></div>',
        function() {
          function draw() {
            var ql = q.toLowerCase();
            var list = active.filter(function(m) {
              var k = parseKyc(m);
              if (!ql) return true;
              return String(m.name).toLowerCase().indexOf(ql) !== -1 ||
                     String(k.nid).indexOf(ql) !== -1 ||
                     String(k.nominee_name).toLowerCase().indexOf(ql) !== -1;
            });
            var box = document.getElementById('kyc-dir-list');
            box.innerHTML = list.map(function(m) {
              var k = parseKyc(m);
              var complete = !!(k.nid && k.nominee_name);
              return '<div class="neo-inset" style="margin-bottom:8px;">' +
                '<div class="row-between">' +
                  '<strong>' + FS.esc(m.name) + ' <span class="muted">#' + FS.esc(FS.padMemberNo(m.member_no)) + '</span></strong>' +
                  (k.verified ? '<span class="badge badge-green">ভেরিফায়েড ✓</span>' : (complete ? '<span class="badge badge-blue">তথ্য পূর্ণ</span>' : '<span class="badge badge-coral">KYC অসম্পূর্ণ</span>')) +
                '</div>' +
                '<div class="muted" style="margin-top:3px;">NID: ' + FS.esc(k.nid || '-') + ' • পেশা: ' + FS.esc(k.profession || '-') + '</div>' +
                '<div class="muted">নমিনি: ' + FS.esc(k.nominee_name || '-') + (k.nominee_relation ? ' (' + FS.esc(k.nominee_relation) + ' • ' + FS.toBn(k.nominee_percent) + '%)' : '') + '</div>' +
                '<div class="row-gap" style="margin-top:8px;justify-content:flex-end;">' +
                  '<button class="btn btn-sm btn-blue" data-kd-edit="' + FS.esc(m.member_id) + '">KYC এডিট</button>' +
                  '<button class="btn btn-sm btn-gold" data-kd-id="' + FS.esc(m.member_id) + '">ID কার্ড</button>' +
                '</div>' +
              '</div>';
            }).join('') || '<div class="muted-center">কোনো সদস্য পাওয়া যায়নি।</div>';

            box.querySelectorAll('[data-kd-edit]').forEach(function(b) {
              b.onclick = function() { FS.KycIdCard.openKycModal(state, b.getAttribute('data-kd-edit')); };
            });
            box.querySelectorAll('[data-kd-id]').forEach(function(b) {
              b.onclick = function() { FS.KycIdCard.openIdCardModal(state, b.getAttribute('data-kd-id')); };
            });
          }
          draw();
          document.getElementById('kyc-dir-q').oninput = function(e) { q = e.target.value; draw(); };
        }
      );
    },

    openIdCardModal: function(state, memberId) {
      var m = (state.members || []).find(function(x) { return x.member_id === memberId; });
      if (!m) return;
      var st = state.settings || {};
      var k = parseKyc(m);
      var mst = FS.SmartPay ? FS.SmartPay.computeMemberStatus(state, m) : { effectiveShares: m.shares || 1, totalPrincipal: 0 };

      FS.UI.openModal('ডিজিটাল মেম্বার ID কার্ড — ' + m.name,
        '<div style="text-align:center;"><canvas id="idcard-canvas" class="idcard-canvas" width="620" height="390"></canvas></div>' +
        '<button id="btn-idcard-dl" class="btn btn-coral" style="width:100%;margin-top:12px;">' + FSIcons.svg('download', 15) + ' ID কার্ড (JPG) সেভ / শেয়ার করুন</button>',
        async function() {
          var c = document.getElementById('idcard-canvas');
          var ctx = c.getContext('2d');

          // Executive Emerald & Neo-Glass Card Background
          var bg = ctx.createLinearGradient(0, 0, 620, 390);
          bg.addColorStop(0, '#0F4C3A');
          bg.addColorStop(0.55, '#146C51');
          bg.addColorStop(1, '#0C342B');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, 620, 390);

          // Decorative Coral/Gold Top Ribbon
          var rib = ctx.createLinearGradient(0, 0, 620, 0);
          rib.addColorStop(0, '#FF8E53');
          rib.addColorStop(1, '#F59E0B');
          ctx.fillStyle = rib;
          ctx.fillRect(0, 0, 620, 12);

          // Subtle Glass Inner Panel
          ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
          ctx.fillRect(20, 26, 580, 344);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
          ctx.lineWidth = 2;
          ctx.strokeRect(20, 26, 580, 344);

          // Somity Logo + Header
          var logo = await loadImg(st.icon_data_url || './icon-192.png');
          if (logo) ctx.drawImage(logo, 38, 40, 56, 56);

          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 24px sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(String(st.name || 'ফ্রেন্ডস সমবায় সমিতি').slice(0, 30), 108, 66);
          ctx.fillStyle = '#D1FAE5';
          ctx.font = '14px sans-serif';
          ctx.fillText('ডিজিটাল সদস্য পরিচয়পত্র (MEMBER ID CARD) • কোড: ' + (st.invite_code || '-'), 108, 90);

          // Member Photo Box
          ctx.fillStyle = '#E2E8F0';
          ctx.fillRect(40, 118, 128, 148);
          var photo = await loadImg(m.photo_url);
          if (photo) {
            ctx.drawImage(photo, 40, 118, 128, 148);
          } else {
            ctx.fillStyle = '#1E293B';
            ctx.font = 'bold 54px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(String(m.name || '?').slice(0, 1), 104, 210);
          }
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 3;
          ctx.strokeRect(40, 118, 128, 148);

          // Member Details
          ctx.textAlign = 'left';
          ctx.fillStyle = '#FDE68A';
          ctx.font = 'bold 22px sans-serif';
          ctx.fillText(String(m.name || '').slice(0, 26), 192, 146);

          ctx.fillStyle = '#FFFFFF';
          ctx.font = '15px sans-serif';
          var lines = [
            'সদস্য নং: #' + FS.padMemberNo(m.member_no) + '   |   রোল: ' + (FS.ROLE_LABELS[m.role] || m.role),
            'মোবাইল: ' + FS.toBn(m.phone || '-'),
            'এলাকা / ঠিকানা: ' + String(k.address || m.area || 'সাধারণ').slice(0, 30),
            'শেয়ার: ' + FS.toBn(mst.effectiveShares) + '   |   যোগদান: ' + FS.formatDateBn(m.joined_at),
            'নমিনি: ' + (k.nominee_name ? (k.nominee_name + (k.nominee_relation ? ' (' + k.nominee_relation + ')' : '')) : 'উল্লেখ নেই')
          ];
          var ly = 180;
          lines.forEach(function(ln) {
            ctx.fillText(ln, 192, ly);
            ly += 29;
          });

          // Official Seal & Signature Footer
          var seal = await loadImg(st.seal_data_url);
          if (seal) ctx.drawImage(seal, 44, 286, 68, 68);
          var sig = await loadImg(st.signature_data_url);
          if (sig) ctx.drawImage(sig, 430, 290, 130, 46);

          ctx.fillStyle = '#D1FAE5';
          ctx.font = '13px sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText('অনুমোদিত স্বাক্ষর • ' + (st.name || 'সমিতি'), 580, 355);

          document.getElementById('btn-idcard-dl').onclick = function() {
            var dataUrl = c.toDataURL('image/jpeg', 0.92);
            var fname = 'ID_Card_' + FS.padMemberNo(m.member_no) + '.jpg';
            if (global.FriendsBridge && typeof global.FriendsBridge.shareReceiptPng === 'function') {
              global.FriendsBridge.shareReceiptPng(dataUrl, fname);
            } else {
              var a = document.createElement('a');
              a.href = dataUrl; a.download = fname; a.click();
            }
            FS.UI.toast('ডিজিটাল ID কার্ড প্রস্তুত ✓');
          };
        }
      );
    }
  };
})(window);
