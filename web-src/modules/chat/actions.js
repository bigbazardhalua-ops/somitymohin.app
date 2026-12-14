(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  var selectedMap = {}; // msg_id -> true
  var EDIT_WINDOW_MS = 15 * 60 * 1000;

  function clearKey(sid, ch) {
    return String(sid || '') + '::' + String(ch || 'general');
  }

  function getHiddenList() {
    var arr = FS.Store ? FS.Store.getGlobal('chat_hidden_ids', []) : [];
    return Array.isArray(arr) ? arr : [];
  }

  function getHiddenSet() {
    var set = {};
    getHiddenList().forEach(function(id) { if (id) set[String(id)] = true; });
    return set;
  }

  function hideMessagesForMe(msgIds) {
    var cur = getHiddenList();
    var seen = getHiddenSet();
    (msgIds || []).forEach(function(id) {
      var s = String(id || '');
      if (s && !seen[s]) { seen[s] = true; cur.push(s); }
    });
    var trimmed = cur.slice(-200);
    if (FS.Store) FS.Store.setGlobal('chat_hidden_ids', trimmed);
    if (FS.Auth && typeof FS.Auth.syncCloudPrefs === 'function') {
      FS.Auth.syncCloudPrefs({ chat_hidden_ids: trimmed });
    }
    return trimmed;
  }

  function getClearedTs(uid, sid, ch) {
    var gMap = FS.Store ? FS.Store.getGlobal('chat_cleared_map', {}) : {};
    var cloudTs = Number((gMap && gMap[clearKey(sid, ch)]) || 0);
    var localMap = (FS.Store && uid && sid) ? FS.Store.getTenant(uid, sid, 'chat_cleared_ts', {}) : {};
    var localTs = Number((localMap && localMap[ch]) || 0);
    return Math.max(cloudTs, localTs);
  }

  function setClearedTs(uid, sid, ch, ts) {
    var val = Math.max(0, Number(ts || 0));
    if (FS.Store && uid && sid) {
      var lMap = FS.Store.getTenant(uid, sid, 'chat_cleared_ts', {});
      lMap[ch] = val;
      FS.Store.setTenant(uid, sid, 'chat_cleared_ts', lMap);
    }
    if (FS.Store) {
      var gMap = FS.Store.getGlobal('chat_cleared_map', {});
      if (!gMap || typeof gMap !== 'object' || Array.isArray(gMap)) gMap = {};
      if (val > 0) gMap[clearKey(sid, ch)] = val;
      else delete gMap[clearKey(sid, ch)];
      FS.Store.setGlobal('chat_cleared_map', gMap);
      if (FS.Auth && typeof FS.Auth.syncCloudPrefs === 'function') {
        FS.Auth.syncCloudPrefs({ chat_cleared_map: gMap });
      }
    }
  }

  function isMsgDeleted(m) {
    if (!m) return false;
    var meta = FS.safeJson ? FS.safeJson(m.meta_json, {}) : {};
    return !!(meta && meta.deleted_for_all);
  }

  function canEditMsg(m, rm) {
    if (!m || !rm || m._pending || m.poll_json) return false;
    if (m.sender_id !== rm.uid) return false;
    var meta = FS.safeJson ? FS.safeJson(m.meta_json, {}) : {};
    if (meta.deleted_for_all || meta.media_type) return false;
    return (Date.now() - Number(m.created_at || 0)) <= EDIT_WINDOW_MS;
  }

  function canUnsendMsg(m, rm) {
    if (!m || !rm || m._pending || isMsgDeleted(m)) return false;
    if (m.sender_id === rm.uid) return true;
    return !rm.isDm && !!rm.isAdmin;
  }

  function openEditModal(state, rm, m, displayFn) {
    var plain = displayFn(rm.sid, m);
    FS.UI.openModal('বার্তা এডিট করুন (১৫ মিনিটের মধ্যে)',
      '<textarea id="ce-txt" class="neo-textarea" rows="3">' + FS.esc(plain) + '</textarea>' +
      '<div class="muted" style="margin-top:6px;font-size:11.5px;">এডিট করলে বার্তার পাশে (এডিটেড) চিহ্ন দেখাবে।</div>' +
      '<button id="btn-ce-save" class="btn btn-coral" style="width:100%;margin-top:12px;">আপডেট করুন ✓</button>',
      function() {
        document.getElementById('btn-ce-save').onclick = async function() {
          var nextPlain = document.getElementById('ce-txt').value.trim();
          if (!nextPlain) return FS.UI.toast('খালি বার্তা সেভ করা যাবে না');
          var wireText = nextPlain;
          var isEnc = false;
          if (rm.isDm && FS.DmCrypto) {
            wireText = FS.DmCrypto.encrypt(rm.sid, rm.curChan, nextPlain);
            isEnc = true;
          }
          FS.UI.closeModal();
          FS._ChatActions.clearSelection();
          await FS.Sync.enqueueChatFast(rm.sid, 'chat_edit', {
            msg_id: m.msg_id,
            text: wireText,
            encrypted: isEnc
          }, null);
          FS.UI.toast('বার্তা এডিট হয়েছে ✓');
        };
      }
    );
  }

  function openImageLightbox(imgSrc, senderName, timeStr) {
    if (!imgSrc) return;
    FS.UI.openModal((senderName || 'ছবি') + (timeStr ? (' • ' + timeStr) : ''),
      '<div style="text-align:center;">' +
        '<img src="' + FS.esc(imgSrc) + '" class="chat-lightbox-img" alt="ছবি" />' +
        '<div style="margin-top:10px;">' +
          '<a href="' + FS.esc(imgSrc) + '" download="somity_chat_photo.jpg" class="btn btn-sm btn-blue" style="text-decoration:none;">ছবি সেভ করুন</a>' +
        '</div>' +
      '</div>'
    );
  }

  function confirmClearChat(rm, hasCleared, onDone) {
    if (hasCleared) {
      setClearedTs(rm.uid, rm.sid, rm.curChan, 0);
      FS.UI.toast('ক্লিয়ার করা চ্যাট ফিরিয়ে আনা হয়েছে ✓');
      if (typeof onDone === 'function') onDone();
      return;
    }
    FS.UI.confirmModal('পুরো চ্যাট ক্লিয়ার করুন',
      'শুধু আপনার অ্যাকাউন্ট থেকে এই চ্যাটের সব পুরোনো বার্তা ক্লিয়ার করতে চান? (নতুন ফোনে লগইন করলেও এটি ক্লিয়ার থাকবে, অন্যদের চ্যাট অক্ষত থাকবে।)',
      'হ্যাঁ, ক্লিয়ার করুন',
      function() {
        setClearedTs(rm.uid, rm.sid, rm.curChan, Date.now());
        FS._ChatActions.clearSelection();
        FS.UI.toast('আপনার অ্যাকাউন্ট থেকে চ্যাট ক্লিয়ার হয়েছে ✓');
        if (typeof onDone === 'function') onDone();
      }, true
    );
  }

  function renderSelectBarHtml(rm, msgMap) {
    var ids = Object.keys(selectedMap).filter(function(k) { return selectedMap[k] && msgMap[k]; });
    if (!ids.length) return '';
    var msgs = ids.map(function(id) { return msgMap[id]; });
    var one = msgs.length === 1 ? msgs[0] : null;
    var allCanUnsend = msgs.every(function(m) { return canUnsendMsg(m, rm); });
    var canEditOne = one && canEditMsg(one, rm);

    return '<div class="chat-select-bar" id="chat-sel-bar">' +
      '<div class="row-gap" style="gap:6px;">' +
        '<button type="button" id="btn-cs-close" class="btn btn-sm" style="padding:4px 9px;">✕</button>' +
        '<strong>' + FS.toBn(ids.length) + 'টি সিলেক্ট</strong>' +
      '</div>' +
      '<div class="row-gap" style="gap:5px;">' +
        '<button type="button" id="btn-cs-copy" class="btn btn-sm">কপি</button>' +
        (one && rm.canWrite && !isMsgDeleted(one) ? '<button type="button" id="btn-cs-reply" class="btn btn-sm btn-blue">রিপ্লাই</button>' : '') +
        (canEditOne ? '<button type="button" id="btn-cs-edit" class="btn btn-sm btn-gold">এডিট</button>' : '') +
        '<button type="button" id="btn-cs-del-me" class="btn btn-sm">আমার থেকে মুছুন</button>' +
        (allCanUnsend ? '<button type="button" id="btn-cs-unsend" class="btn btn-sm btn-danger">সবার থেকে মুছুন</button>' : '') +
      '</div>' +
    '</div>';
  }

  function bindSelectBar(container, state, rm, msgMap, displayFn, onReply, onRerender) {
    var ids = Object.keys(selectedMap).filter(function(k) { return selectedMap[k] && msgMap[k]; });
    if (!ids.length) return;
    var msgs = ids.map(function(id) { return msgMap[id]; });

    var closeBtn = document.getElementById('btn-cs-close');
    if (closeBtn) closeBtn.onclick = function() { FS._ChatActions.clearSelection(); onRerender(); };

    var copyBtn = document.getElementById('btn-cs-copy');
    if (copyBtn) {
      copyBtn.onclick = function() {
        var joined = msgs.map(function(m) { return displayFn(rm.sid, m); }).filter(Boolean).join('\n');
        if (navigator.clipboard && joined) {
          navigator.clipboard.writeText(joined).then(function() { FS.UI.toast('কপি হয়েছে ✓'); }).catch(function() {});
        } else {
          FS.UI.toast(joined ? 'টেক্সট কপি প্রস্তুত' : 'কপি করার মতো টেক্সট নেই');
        }
        FS._ChatActions.clearSelection();
        onRerender();
      };
    }

    var repBtn = document.getElementById('btn-cs-reply');
    if (repBtn && msgs.length === 1) {
      repBtn.onclick = function() {
        var m = msgs[0];
        FS._ChatActions.clearSelection();
        if (typeof onReply === 'function') onReply(m);
      };
    }

    var editBtn = document.getElementById('btn-cs-edit');
    if (editBtn && msgs.length === 1) {
      editBtn.onclick = function() { openEditModal(state, rm, msgs[0], displayFn); };
    }

    var delMeBtn = document.getElementById('btn-cs-del-me');
    if (delMeBtn) {
      delMeBtn.onclick = function() {
        hideMessagesForMe(ids);
        FS._ChatActions.clearSelection();
        FS.UI.toast(FS.toBn(ids.length) + 'টি বার্তা শুধু আপনার থেকে মুছে ফেলা হয়েছে ✓');
        onRerender();
      };
    }

    var unsendBtn = document.getElementById('btn-cs-unsend');
    if (unsendBtn) {
      unsendBtn.onclick = function() {
        FS.UI.confirmModal('সবার থেকে মুছুন (Unsend)',
          'নির্বাচিত ' + FS.toBn(ids.length) + 'টি বার্তা সবার চ্যাট থেকে স্থায়ীভাবে মুছে ফেলতে চান?',
          'হ্যাঁ, সবার থেকে মুছুন',
          async function() {
            var ops = ids.map(function(id) { return { kind: 'chat_unsend', payload: { msg_id: id } }; });
            FS._ChatActions.clearSelection();
            if (ops.length === 1) {
              await FS.Sync.enqueueChatFast(rm.sid, 'chat_unsend', ops[0].payload, null);
            } else {
              await FS.Sync.enqueueBatch(rm.sid, ops);
            }
            FS.UI.toast('সবার থেকে মুছে ফেলা হয়েছে ✓');
            onRerender();
          }, true
        );
      };
    }
  }

  FS._ChatActions = {
    getHiddenSet: getHiddenSet,
    hideMessagesForMe: hideMessagesForMe,
    getClearedTs: getClearedTs,
    setClearedTs: setClearedTs,
    isMsgDeleted: isMsgDeleted,
    canEditMsg: canEditMsg,
    canUnsendMsg: canUnsendMsg,
    hasSelection: function() { return Object.keys(selectedMap).some(function(k) { return !!selectedMap[k]; }); },
    isSelected: function(id) { return !!selectedMap[id]; },
    toggleSelect: function(id) {
      if (!id) return;
      if (selectedMap[id]) delete selectedMap[id];
      else selectedMap[id] = true;
    },
    clearSelection: function() { selectedMap = {}; },
    renderSelectBarHtml: renderSelectBarHtml,
    bindSelectBar: bindSelectBar,
    openEditModal: openEditModal,
    openImageLightbox: openImageLightbox,
    confirmClearChat: confirmClearChat
  };
})(window);
