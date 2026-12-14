(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  var topMode = 'rooms'; // 'recent' | 'rooms' | 'dm'
  var activeChannel = 'general';
  var activeDmPeer = null; // { user_id, name, member_no }
  var pendingDeepLink = null; // { somity_id, channel, peer_uid }
  var replyTarget = null;
  var searchText = '';
  var chatPageLimit = 100;
  var mediaRecorder = null;
  var recChunks = [];
  var isRecording = false;
  var lastContainer = null;

  var QUICK_EMOJIS = ['👍', '❤️', '😂', '🔥', '👏'];
  var QUICK_CHIPS = ['আসসালামু আলাইকুম', 'কিস্তি পাঠিয়ে দিয়েছি ✓', 'ধন্যবাদ', 'মিটিং কবে?', 'আমি একমত 👍'];

  function formatTimeOnlyBn(ts) {
    if (!ts) return '';
    var d = new Date(Number(ts));
    if (isNaN(d.getTime())) return '';
    var h = d.getHours();
    var m = String(d.getMinutes()).padStart(2, '0');
    return FS.toBn((h % 12 || 12) + ':' + m) + (h >= 12 ? ' PM' : ' AM');
  }

  function dateDayKey(ts) {
    var d = new Date(Number(ts || 0));
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function formatDateSeparatorBn(ts) {
    var d = new Date(Number(ts || 0));
    if (isNaN(d.getTime())) return '';
    var now = new Date();
    var todayKey = dateDayKey(now.getTime());
    var yestKey = dateDayKey(now.getTime() - 86400000);
    var k = dateDayKey(ts);
    if (k === todayKey) return 'আজ';
    if (k === yestKey) return 'গতকাল';
    return FS.formatDateBn(ts);
  }

  function makeDmChannel(uidA, uidB) {
    var pair = [String(uidA || ''), String(uidB || '')].sort();
    return 'dm::' + pair[0] + '::' + pair[1];
  }

  function displayMsgText(somityId, m) {
    if (!m || !m.text) return '';
    var ch = String(m.channel || '');
    if ((ch.indexOf('dm::') === 0 || ch.indexOf('dm_') === 0) && FS.DmCrypto && FS.DmCrypto.isEncrypted(m.text)) {
      return FS.DmCrypto.decrypt(somityId, ch, m.text);
    }
    return String(m.text || '');
  }

  function applyPendingDeepLink(state, uid) {
    if (!pendingDeepLink || pendingDeepLink.somity_id !== FS.App.activeSomityId) return;
    var dl = pendingDeepLink;
    pendingDeepLink = null;
    if (dl.channel === 'dm' && dl.peer_uid && dl.peer_uid !== uid) {
      var peerM = (state.members || []).find(function(m) { return m.user_id === dl.peer_uid && m.status === 'active'; });
      topMode = 'dm';
      activeDmPeer = peerM
        ? { user_id: peerM.user_id, name: peerM.name, member_no: peerM.member_no }
        : { user_id: dl.peer_uid, name: 'ব্যক্তিগত চ্যাট', member_no: '-' };
      replyTarget = null;
      return;
    }
    if (dl.channel === 'admin_room' || dl.channel === 'announcements' || dl.channel === 'notice') {
      topMode = 'rooms';
      activeChannel = dl.channel === 'notice' ? 'announcements' : dl.channel;
      activeDmPeer = null;
      replyTarget = null;
      return;
    }
    topMode = 'rooms';
    activeChannel = 'general';
    activeDmPeer = null;
  }

  function getRoomMeta(state) {
    var session = FS.Auth.getSession();
    var uid = session && session.user ? session.user.user_id : '';
    var sid = FS.App.activeSomityId;
    var isMemView = FS.isMemberViewActive ? FS.isMemberViewActive(state) : (state.role === 'member');
    var isAdmin = !isMemView && FS.hasPerm(state, 'can_post_notice');
    var isCommittee = !isMemView && (['owner', 'admin', 'cashier', 'auditor'].indexOf(state.role) !== -1 || FS.hasPerm(state, 'can_view_audit'));
    if (activeDmPeer && activeDmPeer.user_id === uid) activeDmPeer = null; // Hard Self-DM guard
    var isDm = topMode === 'dm' && !!activeDmPeer;
    var curChan = isDm ? makeDmChannel(uid, activeDmPeer.user_id) : activeChannel;
    if (!isDm && curChan === 'admin_room' && !isCommittee) curChan = activeChannel = 'general';
    var canWrite = isDm || curChan === 'general' || (curChan === 'announcements' && isAdmin) || (curChan === 'admin_room' && isCommittee);
    return { uid: uid, sid: sid, isAdmin: isAdmin, isCommittee: isCommittee, isDm: isDm, curChan: curChan, canWrite: canWrite };
  }

  function buildMessagesHtml(state, rm) {
    var allMsgs = (state.chat || []).slice().sort(function(a, b) {
      return Number(a.created_at || 0) - Number(b.created_at || 0);
    });
    var activeMemsCount = (state.members || []).filter(function(m) { return m.status === 'active'; }).length || 1;
    var clearedBefore = FS._ChatActions ? FS._ChatActions.getClearedTs(rm.uid, rm.sid, rm.curChan) : 0;
    var hiddenSet = FS._ChatActions ? FS._ChatActions.getHiddenSet() : {};

    var msgMap = {};
    allMsgs.forEach(function(m) { msgMap[m.msg_id] = m; });

    var filtered = allMsgs.filter(function(m) {
      if (!m || hiddenSet[m.msg_id]) return false;
      if (clearedBefore > 0 && Number(m.created_at || 0) <= clearedBefore) return false;
      if (!rm.isDm && rm.curChan === 'polls') {
        if (!m.poll_json) return false;
      } else {
        if (m.channel !== rm.curChan) return false;
      }
      if (searchText) {
        var q = searchText.toLowerCase();
        var plain = displayMsgText(rm.sid, m).toLowerCase();
        return plain.indexOf(q) !== -1 || String(m.sender_name || '').toLowerCase().indexOf(q) !== -1;
      }
      return true;
    });

    var pinnedInChannel = filtered.filter(function(m) {
      return m.is_pinned === 'yes' && !(FS._ChatActions && FS._ChatActions.isMsgDeleted(m));
    }).slice(-1)[0];
    var olderCount = Math.max(0, filtered.length - chatPageLimit);
    var visibleMsgs = olderCount > 0 ? filtered.slice(filtered.length - chatPageLimit) : filtered;
    var loadMoreHtml = olderCount > 0
      ? '<div style="text-align:center;margin-bottom:10px;"><button type="button" id="btn-chat-load-more" class="btn btn-sm btn-blue">আরও পুরোনো বার্তা দেখুন (বাকি ' + FS.toBn(olderCount) + 'টি)</button></div>'
      : '';

    var prevDayKey = '';
    var listHtml = visibleMsgs.length ? loadMoreHtml + visibleMsgs.map(function(m) {
      var dayK = dateDayKey(m.created_at);
      var sepHtml = (dayK && dayK !== prevDayKey)
        ? '<div class="chat-date-sep"><span class="chat-date-pill">' + FS.esc(formatDateSeparatorBn(m.created_at)) + '</span></div>'
        : '';
      prevDayKey = dayK;

      var mine = m.sender_id === rm.uid;
      var isNotice = m.channel === 'announcements';
      var meta = FS.safeJson ? FS.safeJson(m.meta_json, {}) : {};
      var isDeleted = !!(meta && meta.deleted_for_all);
      var isSel = FS._ChatActions && FS._ChatActions.isSelected(m.msg_id);
      var plainText = isDeleted ? '' : displayMsgText(rm.sid, m);
      var isReceiptCard = !isDeleted && plainText.indexOf('[রসিদ]') === 0;
      var poll = !isDeleted && FS.safeJson ? FS.safeJson(m.poll_json, null) : null;

      var replyHtml = '';
      if (!isDeleted && m.reply_to && msgMap[m.reply_to]) {
        var orig = msgMap[m.reply_to];
        var origDel = FS._ChatActions && FS._ChatActions.isMsgDeleted(orig);
        var origPlain = origDel ? '🚫 মুছে ফেলা বার্তা' : displayMsgText(rm.sid, orig);
        replyHtml = '<div class="chat-reply-quote"><strong>' + FS.esc(orig.sender_name) + '</strong>: ' + FS.esc(origPlain.slice(0, 90)) + '</div>';
      }

      var mediaHtml = '';
      if (!isDeleted && meta.media_type === 'image' && meta.media_url) {
        mediaHtml = '<img src="' + FS.esc(meta.media_url) + '" class="chat-media-img" style="cursor:pointer;" data-lb-msg="' + FS.esc(m.msg_id) + '" alt="ছবি" />';
      } else if (!isDeleted && meta.media_type === 'audio' && meta.media_url) {
        mediaHtml = '<audio controls class="chat-audio" src="' + FS.esc(meta.media_url) + '"></audio>';
      }

      var pollHtml = '';
      if (poll && Array.isArray(poll.options)) {
        var votes = poll.votes || {};
        var totalVotes = Object.keys(votes).length;
        var myVoteIdx = votes.hasOwnProperty(rm.uid) ? Number(votes[rm.uid]) : -1;
        pollHtml = '<div style="margin-top:8px;">' +
          poll.options.map(function(opt, idx) {
            var cnt = Object.keys(votes).filter(function(u) { return Number(votes[u]) === idx; }).length;
            var pct = totalVotes > 0 ? Math.round((cnt / totalVotes) * 100) : 0;
            var votedMe = myVoteIdx === idx;
            return '<button type="button" class="poll-opt-btn ' + (votedMe ? 'voted' : '') + '" data-vote-msg="' + FS.esc(m.msg_id) + '" data-vote-opt="' + idx + '">' +
              '<span class="poll-opt-fill" style="width:' + pct + '%;"></span>' +
              '<span class="poll-opt-inner"><span>' + (votedMe ? '✓ ' : '') + FS.esc(opt) + '</span><span>' + FS.toBn(cnt) + ' (' + FS.toBn(pct) + '%)</span></span>' +
            '</button>';
          }).join('') +
          '<div class="muted" style="margin-top:6px;text-align:right;">মোট ভোট: ' + FS.toBn(totalVotes) + ' / ' + FS.toBn(activeMemsCount) + ' জন</div>' +
        '</div>';
      }

      var reacts = !isDeleted ? (meta.reactions || {}) : {};
      var reactKeys = Object.keys(reacts).filter(function(ek) { return Array.isArray(reacts[ek]) && reacts[ek].length > 0; });
      var reactBarHtml = reactKeys.length ? (
        '<div class="react-bar">' +
          reactKeys.map(function(ek) {
            var arr = reacts[ek];
            var iReacted = arr.indexOf(rm.uid) !== -1;
            return '<button type="button" class="react-chip ' + (iReacted ? 'mine' : '') + '" data-react-msg="' + FS.esc(m.msg_id) + '" data-react-emo="' + FS.esc(ek) + '">' + ek + ' ' + FS.toBn(arr.length) + '</button>';
          }).join('') +
        '</div>'
      ) : '';

      var bodyHtml = isDeleted
        ? '<div class="chat-deleted-msg">🚫 এই বার্তাটি মুছে ফেলা হয়েছে</div>'
        : (isReceiptCard
          ? '<div class="chat-receipt-card"><div style="font-weight:700;color:#059669;margin-bottom:3px;">' + FSIcons.svg('receipt', 14) + ' শেয়ারকৃত ডিজিটাল রসিদ</div><div>' + FS.esc(plainText.replace('[রসিদ]', '').trim()) + '</div></div>'
          : (plainText ? '<div style="white-space:pre-wrap;word-break:break-word;">' + FS.esc(plainText) + (meta.edited_at ? '<span class="chat-edited-tag">(এডিটেড)</span>' : '') + '</div>' : ''));

      var statusTick = mine ? (m._pending ? ' 🕒' : ' ✓') : '';
      var encLock = (!isDeleted && rm.isDm && FS.DmCrypto && FS.DmCrypto.isEncrypted(m.text)) ? ' 🔒' : '';

      return sepHtml +
        '<div class="chat-bubble ' + (mine ? 'mine' : '') + (isNotice ? ' notice' : '') + (isSel ? ' selected' : '') + '" data-msg-card="' + FS.esc(m.msg_id) + '" style="' + (m._pending ? 'opacity:0.78;' : '') + '">' +
          '<div class="chat-meta row-between">' +
            '<span>' + (isSel ? '☑️ ' : '') + FS.esc(m.sender_name) + (m.is_pinned === 'yes' && !isDeleted ? ' • পিন্ড' : '') + encLock + '</span>' +
            '<span>' + formatTimeOnlyBn(m.created_at) + statusTick + '</span>' +
          '</div>' +
          replyHtml + bodyHtml + mediaHtml + pollHtml + reactBarHtml +
          (!m._pending ?
            '<div class="chat-bubble-actions">' +
              '<button type="button" class="chat-act-link" data-sel-msg="' + FS.esc(m.msg_id) + '">' + (isSel ? 'আনমার্ক' : 'মার্ক') + '</button>' +
              (!isDeleted ? '<button type="button" class="chat-act-link" data-react-pick="' + FS.esc(m.msg_id) + '">😊+</button>' : '') +
              (!isDeleted && rm.canWrite ? '<button type="button" class="chat-act-link" data-reply-id="' + FS.esc(m.msg_id) + '">রিপ্লাই</button>' : '') +
              (!isDeleted && rm.isAdmin && !rm.isDm ? '<button type="button" class="chat-act-link" data-pin-id="' + FS.esc(m.msg_id) + '" data-pin-next="' + (m.is_pinned === 'yes' ? '0' : '1') + '">' + (m.is_pinned === 'yes' ? 'আনপিন' : 'পিন') + '</button>' : '') +
            '</div>' : '') +
        '</div>';
    }).join('') : '<div class="muted-center">এই চ্যানেলে এখনো কোনো বার্তা নেই।</div>';

    return { listHtml: listHtml, msgMap: msgMap, pinnedInChannel: pinnedInChannel, clearedBefore: clearedBefore };
  }

  function bindMessageActions(scrollEl, state, rm, msgMap) {
    if (!scrollEl) return;
    function rerenderRoom() {
      if (lastContainer) FS.Chat.render(lastContainer, state);
    }

    scrollEl.querySelectorAll('[data-sel-msg]').forEach(function(btn) {
      btn.onclick = function(e) {
        if (e && e.stopPropagation) e.stopPropagation();
        if (FS._ChatActions) FS._ChatActions.toggleSelect(btn.getAttribute('data-sel-msg'));
        rerenderRoom();
      };
    });

    scrollEl.querySelectorAll('[data-msg-card]').forEach(function(card) {
      var mid = card.getAttribute('data-msg-card');
      card.oncontextmenu = function(e) {
        if (e && e.preventDefault) e.preventDefault();
        if (FS._ChatActions) { FS._ChatActions.toggleSelect(mid); rerenderRoom(); }
      };
      card.onclick = function(e) {
        if (!FS._ChatActions || !FS._ChatActions.hasSelection()) return;
        if (e && e.target && e.target.closest && e.target.closest('button,a,audio,img')) return;
        FS._ChatActions.toggleSelect(mid);
        rerenderRoom();
      };
    });

    scrollEl.querySelectorAll('[data-lb-msg]').forEach(function(img) {
      img.onclick = function() {
        var m = msgMap[img.getAttribute('data-lb-msg')];
        if (!m || !FS._ChatActions) return;
        var meta = FS.safeJson ? FS.safeJson(m.meta_json, {}) : {};
        FS._ChatActions.openImageLightbox(meta.media_url, m.sender_name, formatTimeOnlyBn(m.created_at));
      };
    });

    scrollEl.querySelectorAll('[data-reply-id]').forEach(function(btn) {
      btn.onclick = function() {
        var m = msgMap[btn.getAttribute('data-reply-id')];
        if (!m) return;
        replyTarget = { msg_id: m.msg_id, sender_name: m.sender_name, text: displayMsgText(rm.sid, m) };
        rerenderRoom();
        var inp = document.getElementById('chat-input');
        if (inp) inp.focus();
      };
    });
    scrollEl.querySelectorAll('[data-pin-id]').forEach(function(btn) {
      btn.onclick = async function() {
        await FS.Sync.enqueueChatFast(rm.sid, 'chat_pin', { msg_id: btn.getAttribute('data-pin-id'), is_pinned: btn.getAttribute('data-pin-next') === '1' }, null);
        FS.UI.toast('পিন আপডেট হয়েছে ✓');
      };
    });
    scrollEl.querySelectorAll('[data-react-msg]').forEach(function(btn) {
      btn.onclick = async function() {
        await FS.Sync.enqueueChatFast(rm.sid, 'chat_react', { msg_id: btn.getAttribute('data-react-msg'), emoji: btn.getAttribute('data-react-emo') }, null);
      };
    });
    scrollEl.querySelectorAll('[data-react-pick]').forEach(function(btn) {
      btn.onclick = function() {
        var mid = btn.getAttribute('data-react-pick');
        FS.UI.openModal('রিঅ্যাকশন দিন',
          '<div class="row-gap" style="justify-content:center;gap:12px;padding:10px 0;">' +
            QUICK_EMOJIS.map(function(e) {
              return '<button type="button" class="btn" style="font-size:22px;padding:10px 14px;" data-pick-e="' + e + '">' + e + '</button>';
            }).join('') +
          '</div>',
          function(root) {
            root.querySelectorAll('[data-pick-e]').forEach(function(eb) {
              eb.onclick = async function() {
                FS.UI.closeModal();
                await FS.Sync.enqueueChatFast(rm.sid, 'chat_react', { msg_id: mid, emoji: eb.getAttribute('data-pick-e') }, null);
              };
            });
          }
        );
      };
    });
    scrollEl.querySelectorAll('[data-vote-msg]').forEach(function(btn) {
      btn.onclick = async function() {
        await FS.Sync.enqueueChatFast(rm.sid, 'poll_vote', { msg_id: btn.getAttribute('data-vote-msg'), option_index: Number(btn.getAttribute('data-vote-opt')) }, null);
        FS.UI.toast('আপনার ভোট গৃহীত হয়েছে ✓');
      };
    });
    var moreBtn = document.getElementById('btn-chat-load-more');
    if (moreBtn) {
      moreBtn.onclick = function() {
        chatPageLimit += 100;
        rerenderRoom();
      };
    }
  }

  FS.Chat = {
    hasActiveSelection: function() { return !!(FS._ChatActions && FS._ChatActions.hasSelection()); },
    clearSelection: function() {
      if (FS._ChatActions) FS._ChatActions.clearSelection();
      if (lastContainer && FS.App && FS.App.activeSomityId) {
        var s = FS.Auth.getSession();
        if (s && s.user) FS.Chat.render(lastContainer, FS.Store.getSomityState(s.user.user_id, FS.App.activeSomityId));
      }
    },
    prepareDeepLinkTarget: function(somityId, channel, peerUid) {
      pendingDeepLink = {
        somity_id: String(somityId || ''),
        channel: String(channel || ''),
        peer_uid: String(peerUid || '')
      };
    },
    openDmWith: function(state, peerUid) {
      var s = FS.Auth ? FS.Auth.getSession() : null;
      var myUid = s && s.user ? s.user.user_id : '';
      if (!peerUid || peerUid === myUid) return false; // Strict Self-DM block!
      var peerM = (state && state.members || []).find(function(m) { return m.user_id === peerUid && m.status === 'active'; });
      if (!peerM) return false;
      topMode = 'dm';
      activeDmPeer = { user_id: peerM.user_id, name: peerM.name, member_no: peerM.member_no };
      replyTarget = null;
      if (FS._ChatActions) FS._ChatActions.clearSelection();
      if (lastContainer) FS.Chat.render(lastContainer, state);
      return true;
    },
    isInDmRoom: function() { return topMode === 'dm' && !!activeDmPeer; },
    exitDmRoom: function() {
      if (topMode === 'dm' && activeDmPeer) {
        activeDmPeer = null;
        replyTarget = null;
        if (FS._ChatActions) FS._ChatActions.clearSelection();
        if (lastContainer && FS.App && FS.App.activeSomityId) {
          var s = FS.Auth.getSession();
          if (s && s.user) FS.Chat.render(lastContainer, FS.Store.getSomityState(s.user.user_id, FS.App.activeSomityId));
        }
        return true;
      }
      return false;
    },
    setChannel: function(ch) {
      topMode = 'rooms';
      activeChannel = ch || 'general';
      activeDmPeer = null;
      replyTarget = null;
      if (FS._ChatActions) FS._ChatActions.clearSelection();
    },

    updateMessagesInPlace: function(state) {
      var scrollEl = document.getElementById('chat-scroll');
      if (!scrollEl || !state) return;
      var rm = getRoomMeta(state);
      FS.Chat.markSeen(rm.uid, rm.sid, state);
      var built = buildMessagesHtml(state, rm);
      scrollEl.innerHTML = built.listHtml;
      scrollEl.scrollTop = scrollEl.scrollHeight;
      bindMessageActions(scrollEl, state, rm, built.msgMap);

      var pinSlot = document.getElementById('chat-pin-slot');
      if (pinSlot) {
        pinSlot.innerHTML = built.pinnedInChannel
          ? ('<div class="chat-pinned-strip"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong style="color:var(--accent);">পিন্ড: </strong>' + FS.esc(displayMsgText(rm.sid, built.pinnedInChannel).slice(0, 95)) + '</div><span class="badge badge-coral">পিন</span></div>')
          : '';
      }
      if (FS.App && typeof FS.App.updateUnreadBadge === 'function') FS.App.updateUnreadBadge();
    },

    getUnreadCount: function(userId, somityId, state) {
      if (!userId || !somityId || !state) return 0;
      var lastSeen = Number(FS.Store.getTenant(userId, somityId, 'last_chat_seen_ts', 0));
      var msgs = state.chat || [];
      if (lastSeen === 0) return 0;
      var hiddenSet = FS._ChatActions ? FS._ChatActions.getHiddenSet() : {};
      return msgs.filter(function(m) {
        return !hiddenSet[m.msg_id] && Number(m.created_at || 0) > lastSeen && m.sender_id !== userId;
      }).length;
    },

    markSeen: function(userId, somityId, state) {
      if (!userId || !somityId || !state) return;
      var maxTs = (state.chat || []).reduce(function(acc, m) {
        return Math.max(acc, Number(m.created_at || 0));
      }, Date.now());
      FS.Store.setTenant(userId, somityId, 'last_chat_seen_ts', maxTs);
      // Immediately clear Android status bar notification for this somity when user views chat!
      if (global.FriendsBridge && typeof global.FriendsBridge.clearChatNotification === 'function') {
        global.FriendsBridge.clearChatNotification(somityId);
      }
    },

    openNotificationArchiveModal: function(state) {
      var session = FS.Auth.getSession();
      var uid = session && session.user ? session.user.user_id : '';
      var sid = FS.App.activeSomityId;
      var seenSet = FS.Store.getTenant(uid, sid, 'notif_seen_ids', {});
      var filterCat = 'all';

      function buildItems() {
        var out = [];
        (state.chat || []).forEach(function(m) {
          if (FS._ChatActions && FS._ChatActions.isMsgDeleted(m)) return;
          if (m.channel === 'announcements' || m.is_pinned === 'yes' || m.poll_json) {
            out.push({
              id: 'N_CH_' + m.msg_id,
              cat: 'notice',
              title: (m.channel === 'announcements' ? 'অফিশিয়াল নোটিশ' : 'পিন্ড বার্তা / পোল') + ' • ' + m.sender_name,
              body: displayMsgText(sid, m),
              ts: Number(m.created_at || 0)
            });
          }
        });
        (state.payment_requests || []).slice(-12).forEach(function(pr) {
          out.push({
            id: 'N_PR_' + pr.req_id,
            cat: 'finance',
            title: 'পেমেন্ট রিকোয়েস্ট (' + (pr.status === 'approved' ? 'অনুমোদিত' : (pr.status === 'rejected' ? 'বাতিল' : 'পেন্ডিং')) + ')',
            body: pr.member_name + ' • ' + FS.taka(pr.amount) + ' (' + pr.method + ')',
            ts: Number(pr.updated_at || pr.created_at || 0)
          });
        });
        (state.governance || []).slice(-10).forEach(function(g) {
          out.push({
            id: 'N_GV_' + g.gov_id,
            cat: 'gov',
            title: 'গভর্নেন্স: ' + g.title,
            body: g.ref_no + ' • ' + g.record_date + ' (' + g.status + ')',
            ts: Number(g.created_at || 0)
          });
        });
        return out.sort(function(a, b) { return b.ts - a.ts; }).slice(0, 40);
      }

      var items = buildItems();
      FS.UI.openModal('নোটিফিকেশন আর্কাইভ (' + FS.toBn(items.length) + ')',
        '<div class="row-between" style="margin-bottom:8px;">' +
          '<div class="chip-bar" style="padding:0;">' +
            [['all', 'সব'], ['notice', 'নোটিশ'], ['finance', 'হিসাব'], ['gov', 'গভর্নেন্স']].map(function(c) {
              return '<button class="chip-btn ' + (filterCat === c[0] ? 'active' : '') + '" data-ncat="' + c[0] + '">' + c[1] + '</button>';
            }).join('') +
          '</div>' +
          '<button id="btn-n-markall" class="btn btn-sm btn-green">সব পঠিত</button>' +
        '</div>' +
        '<div id="notif-arch-list"></div>',
        function(root) {
          function draw() {
            var filtered = filterCat === 'all' ? items : items.filter(function(x) { return x.cat === filterCat; });
            document.getElementById('notif-arch-list').innerHTML = filtered.length === 0
              ? '<div class="neo-inset muted-center">এই ক্যাটাগরিতে কোনো নোটিফিকেশন নেই।</div>'
              : filtered.map(function(it) {
                  var isRead = !!seenSet[it.id];
                  return '<div class="notif-arch-item ' + (isRead ? 'read' : '') + '">' +
                    '<div class="row-between"><strong>' + FS.esc(it.title) + '</strong><span class="muted" style="font-size:11px;">' + FS.formatDateBn(it.ts) + '</span></div>' +
                    '<div class="muted" style="margin-top:3px;">' + FS.esc(String(it.body || '').slice(0, 140)) + '</div>' +
                  '</div>';
                }).join('');
          }
          draw();
          root.querySelectorAll('[data-ncat]').forEach(function(b) {
            b.onclick = function() {
              filterCat = b.getAttribute('data-ncat');
              root.querySelectorAll('[data-ncat]').forEach(function(x) { x.classList.toggle('active', x === b); });
              draw();
            };
          });
          document.getElementById('btn-n-markall').onclick = function() {
            items.forEach(function(it) { seenSet[it.id] = Date.now(); });
            FS.Store.setTenant(uid, sid, 'notif_seen_ids', seenSet);
            FS.UI.toast('সব নোটিফিকেশন পঠিত হিসেবে চিহ্নিত হয়েছে ✓');
            draw();
          };
        }
      );
    },

    render: function(container, state) {
      lastContainer = container;
      var session0 = FS.Auth.getSession();
      var uid0 = session0 && session0.user ? session0.user.user_id : '';
      applyPendingDeepLink(state, uid0);

      var rm = getRoomMeta(state);
      FS.Chat.markSeen(rm.uid, rm.sid, state);
      var soundOn = FS.getChatSound();

      var allMsgs = (state.chat || []).slice().sort(function(a, b) {
        return Number(a.created_at || 0) - Number(b.created_at || 0);
      });

      var headerHtml =
        '<div class="row-between" style="margin-bottom:8px;gap:6px;">' +
          '<div class="seg-tabs" style="flex:1;margin-bottom:0;">' +
            '<button class="seg-tab ' + (topMode === 'recent' ? 'active' : '') + '" data-cmode="recent">সাম্প্রতিক</button>' +
            '<button class="seg-tab ' + (topMode === 'rooms' ? 'active' : '') + '" data-cmode="rooms">গ্রুপ</button>' +
            '<button class="seg-tab ' + (topMode === 'dm' ? 'active' : '') + '" data-cmode="dm">ইনবক্স</button>' +
          '</div>' +
          '<button id="btn-notif-arch" class="btn btn-icon" title="নোটিফিকেশন আর্কাইভ">🔔</button>' +
          '<button id="btn-chat-sound" class="btn btn-icon" title="চ্যাট সাউন্ড">' + (soundOn ? '🔊' : '🔇') + '</button>' +
        '</div>' +
        '<div class="chat-search-row">' +
          '<input id="chat-search-inp" class="neo-input" value="' + FS.esc(searchText) + '" placeholder="বার্তা বা সদস্যের নাম খুঁজুন..." style="padding:8px 12px;font-size:12.5px;" />' +
        '</div>';

      var inboxCtx = {
        searchText: searchText,
        displayFn: displayMsgText,
        makeDmChannel: makeDmChannel,
        bindCommonHeader: bindCommonHeader,
        openDmPeer: function(peer) {
          if (!peer || peer.user_id === rm.uid) return;
          topMode = 'dm';
          activeDmPeer = peer;
          replyTarget = null;
          chatPageLimit = 100;
          if (FS._ChatActions) FS._ChatActions.clearSelection();
          FS.Chat.render(container, state);
        },
        openRoomChannel: function(ch) {
          topMode = 'rooms';
          activeChannel = ch || 'general';
          activeDmPeer = null;
          replyTarget = null;
          chatPageLimit = 100;
          if (FS._ChatActions) FS._ChatActions.clearSelection();
          FS.Chat.render(container, state);
        }
      };

      if (topMode === 'recent' && FS._ChatInbox) {
        FS._ChatInbox.renderRecentThreads(container, state, headerHtml, allMsgs, rm, inboxCtx);
      } else if (topMode === 'dm' && !activeDmPeer && FS._ChatInbox) {
        FS._ChatInbox.renderDmDirectory(container, state, headerHtml, allMsgs, rm, inboxCtx);
      } else {
        renderActiveRoom(container, state, headerHtml, rm);
      }
    }
  };

  function bindCommonHeader(container, state, inActiveRoom) {
    container.querySelectorAll('[data-cmode]').forEach(function(b) {
      b.onclick = function() {
        topMode = b.getAttribute('data-cmode');
        if (topMode !== 'dm') activeDmPeer = null;
        replyTarget = null;
        if (FS._ChatActions) FS._ChatActions.clearSelection();
        FS.Chat.render(container, state);
      };
    });
    var sInp = document.getElementById('chat-search-inp');
    if (sInp) {
      sInp.oninput = function(e) {
        searchText = e.target.value;
        if (inActiveRoom) {
          FS.Chat.updateMessagesInPlace(state);
        } else {
          var pos = sInp.selectionStart || searchText.length;
          FS.Chat.render(container, state);
          var nextInp = document.getElementById('chat-search-inp');
          if (nextInp) { nextInp.focus(); try { nextInp.setSelectionRange(pos, pos); } catch (err) {} }
        }
      };
    }
    var nBtn = document.getElementById('btn-notif-arch');
    if (nBtn) nBtn.onclick = function() { FS.Chat.openNotificationArchiveModal(state); };
    var sndBtn = document.getElementById('btn-chat-sound');
    if (sndBtn) {
      sndBtn.onclick = function() {
        var next = !FS.getChatSound();
        FS.setChatSound(next);
        if (next) FS.playChime();
        FS.UI.toast(next ? 'চ্যাট সাউন্ড চালু' : 'চ্যাট মিউট করা হয়েছে');
        FS.Chat.render(container, state);
      };
    }
  }

  function renderActiveRoom(container, state, headerHtml, rm) {
    var built = buildMessagesHtml(state, rm);
    var selectBarHtml = FS._ChatActions ? FS._ChatActions.renderSelectBarHtml(rm, built.msgMap) : '';

    var roomSubTabsHtml = '';
    if (rm.isDm) {
      roomSubTabsHtml =
        '<div class="glass-card row-between" style="padding:10px 13px;margin-bottom:10px;">' +
          '<div><strong>' + FS.esc(activeDmPeer.name) + '</strong> <span class="badge badge-blue">🔒 এনক্রিপ্টেড DM</span></div>' +
          '<div class="row-gap" style="gap:6px;">' +
            '<button id="btn-dm-back" class="btn btn-sm">← ইনবক্স</button>' +
            '<button id="btn-chat-clr" class="btn btn-sm">' + (built.clearedBefore > 0 ? 'রিসেট' : 'ক্লিয়ার') + '</button>' +
          '</div>' +
        '</div>';
    } else {
      var tabs = [['general', 'গ্রুপ'], ['announcements', 'নোটিশ'], ['polls', 'ভোট']];
      if (rm.isCommittee) tabs.push(['admin_room', 'কমিটি']);
      roomSubTabsHtml =
        '<div class="row-between" style="margin-bottom:8px;gap:6px;">' +
          '<div class="chip-bar" style="padding:0;flex:1;">' +
            tabs.map(function(t) {
              return '<button class="chip-btn ' + (rm.curChan === t[0] ? 'active' : '') + '" data-ch="' + t[0] + '">' + t[1] + '</button>';
            }).join('') +
          '</div>' +
          '<button id="btn-chat-clr" class="btn btn-sm">' + (built.clearedBefore > 0 ? 'রিসেট' : 'ক্লিয়ার') + '</button>' +
        '</div>';
    }

    var pinnedStripHtml = built.pinnedInChannel ? (
      '<div class="chat-pinned-strip"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong style="color:var(--accent);">পিন্ড: </strong>' + FS.esc(displayMsgText(rm.sid, built.pinnedInChannel).slice(0, 95)) + '</div><span class="badge badge-coral">পিন</span></div>'
    ) : '';

    var replyBarHtml = replyTarget ? (
      '<div class="chat-reply-bar"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong>' + FS.esc(replyTarget.sender_name) + '</strong>-এর উত্তরে: ' + FS.esc(String(replyTarget.text || '').slice(0, 55)) + '</div><button type="button" id="btn-cancel-reply" class="btn btn-sm" style="padding:3px 9px;">✕</button></div>'
    ) : '';

    var composerHtml = '';
    if (!rm.isDm && rm.curChan === 'polls') {
      composerHtml = rm.isAdmin
        ? '<button id="btn-new-poll" class="btn btn-coral" style="width:100%;margin-top:12px;">' + FSIcons.svg('poll', 16) + ' নতুন পোল / ভোট তৈরি করুন</button>'
        : '<div class="neo-inset muted-center" style="margin-top:10px;">উপরের যেকোনো অপশনে ট্যাপ করে আপনার ভোট দিন।</div>';
    } else if (rm.canWrite) {
      composerHtml = replyBarHtml +
        '<div class="chat-quick-chips">' +
          QUICK_CHIPS.map(function(qc) {
            return '<button type="button" class="chip-btn" style="padding:4px 10px;font-size:11px;" data-qchip-txt="' + FS.esc(qc) + '">' + FS.esc(qc) + '</button>';
          }).join('') +
        '</div>' +
        '<div class="chat-composer">' +
          '<input id="chat-photo-inp" type="file" accept="image/*" class="hidden" />' +
          '<button type="button" id="btn-chat-photo" class="btn btn-icon" title="ছবি পাঠান">📷</button>' +
          '<button type="button" id="btn-chat-voice" class="btn btn-icon ' + (isRecording ? 'rec-btn-active' : '') + '" title="ভয়েস মেসেজ">🎤</button>' +
          (rm.curChan === 'general' ? '<button type="button" id="btn-share-rcpt-pick" class="btn btn-icon" title="রসিদ শেয়ার">' + FSIcons.svg('receipt', 16) + '</button>' : '') +
          '<input id="chat-input" class="neo-input" placeholder="' + (rm.isDm ? (activeDmPeer.name + '-কে লিখুন...') : (rm.curChan === 'announcements' ? 'অফিশিয়াল নোটিশ লিখুন...' : 'বার্তা লিখুন...')) + '" />' +
          '<button type="button" id="btn-chat-send" class="btn btn-coral">' + FSIcons.svg('send', 16) + '</button>' +
        '</div>';
    } else {
      composerHtml = '<div class="neo-inset muted-center" style="margin-top:10px;">অফিশিয়াল নোটিশ বোর্ডে শুধু এডমিন পোস্ট করতে পারবেন।</div>';
    }

    container.innerHTML = headerHtml + roomSubTabsHtml + selectBarHtml +
      '<div class="neo-card" style="padding:13px;">' +
        '<div id="chat-pin-slot">' + pinnedStripHtml + '</div>' +
        '<div class="chat-list" id="chat-scroll">' + built.listHtml + '</div>' +
        composerHtml +
      '</div>';

    var scrollEl = document.getElementById('chat-scroll');
    if (scrollEl && !(FS._ChatActions && FS._ChatActions.hasSelection())) scrollEl.scrollTop = scrollEl.scrollHeight;

    bindCommonHeader(container, state, true);
    bindMessageActions(scrollEl, state, rm, built.msgMap);

    if (FS._ChatActions) {
      FS._ChatActions.bindSelectBar(container, state, rm, built.msgMap, displayMsgText, function(m) {
        replyTarget = { msg_id: m.msg_id, sender_name: m.sender_name, text: displayMsgText(rm.sid, m) };
        FS.Chat.render(container, state);
        var inp = document.getElementById('chat-input');
        if (inp) inp.focus();
      }, function() {
        var sNow = FS.Auth.getSession();
        var latestSt = (sNow && sNow.user) ? FS.Store.getSomityState(sNow.user.user_id, rm.sid) : state;
        FS.Chat.render(container, latestSt);
      });
    }

    if (document.getElementById('btn-dm-back')) {
      document.getElementById('btn-dm-back').onclick = function() {
        activeDmPeer = null;
        if (FS._ChatActions) FS._ChatActions.clearSelection();
        FS.Chat.render(container, state);
      };
    }
    if (document.getElementById('btn-chat-clr')) {
      document.getElementById('btn-chat-clr').onclick = function() {
        if (FS._ChatActions) {
          FS._ChatActions.confirmClearChat(rm, built.clearedBefore > 0, function() {
            FS.Chat.render(container, state);
          });
        }
      };
    }

    container.querySelectorAll('[data-ch]').forEach(function(b) {
      b.onclick = function() {
        activeChannel = b.getAttribute('data-ch');
        chatPageLimit = 100;
        replyTarget = null;
        if (FS._ChatActions) FS._ChatActions.clearSelection();
        FS.Chat.render(container, state);
      };
    });
    if (document.getElementById('btn-cancel-reply')) {
      document.getElementById('btn-cancel-reply').onclick = function() { replyTarget = null; FS.Chat.render(container, state); };
    }

    async function sendPayload(extra) {
      if (rm.isDm && (!activeDmPeer || activeDmPeer.user_id === rm.uid)) {
        return FS.UI.toast('নিজেকে নিজে ব্যক্তিগত মেসেজ পাঠানো যাবে না');
      }
      var rId = replyTarget ? replyTarget.msg_id : '';
      var hadReply = !!replyTarget;
      replyTarget = null;
      if (hadReply) {
        var rBar = container.querySelector('.chat-reply-bar');
        if (rBar) rBar.remove();
      }

      var rawText = String((extra && extra.text) || '');
      var wireText = rawText;
      var isEnc = false;
      if (rm.isDm && rawText && FS.DmCrypto) {
        wireText = FS.DmCrypto.encrypt(rm.sid, rm.curChan, rawText);
        isEnc = true;
      }

      var payload = Object.assign({
        channel: rm.curChan,
        reply_to: rId,
        is_pinned: (!rm.isDm && rm.curChan === 'announcements')
      }, extra || {}, { text: wireText, encrypted: isEnc });

      if (rm.isDm && activeDmPeer) {
        payload.dm_to_id = activeDmPeer.user_id;
        payload.dm_to_name = activeDmPeer.name;
      }

      var optMeta = { reactions: {} };
      if (payload.media_type && payload.media_url) {
        optMeta.media_type = payload.media_type;
        optMeta.media_url = payload.media_url;
      }
      if (rm.isDm && activeDmPeer) {
        optMeta.dm_to_id = activeDmPeer.user_id;
        optMeta.dm_to_name = activeDmPeer.name;
        optMeta.encrypted = isEnc;
      }

      await FS.Sync.enqueueChatFast(rm.sid, 'chat_send', payload, {
        channel: rm.curChan,
        text: wireText,
        reply_to: rId,
        poll_json: payload.poll ? JSON.stringify(payload.poll) : '',
        is_pinned: payload.is_pinned ? 'yes' : 'no',
        meta_json: JSON.stringify(optMeta)
      });
    }

    container.querySelectorAll('[data-qchip-txt]').forEach(function(b) {
      b.onclick = function() { sendPayload({ text: b.getAttribute('data-qchip-txt') }); };
    });

    var sendBtn = document.getElementById('btn-chat-send');
    var chatInput = document.getElementById('chat-input');
    function doSend() {
      if (!chatInput) return;
      var txt = chatInput.value.trim();
      if (!txt) return;
      chatInput.value = '';
      chatInput.focus();
      sendPayload({ text: txt });
    }
    if (sendBtn) sendBtn.onclick = doSend;
    if (chatInput) chatInput.onkeydown = function(e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); } };

    var phBtn = document.getElementById('btn-chat-photo');
    var phInp = document.getElementById('chat-photo-inp');
    if (phBtn && phInp) {
      phBtn.onclick = function() { phInp.click(); };
      phInp.onchange = async function(e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var imgUrl = await FS.UI.compressImageFile(f, 320);
        await sendPayload({ text: '📷 ছবি', media_type: 'image', media_url: imgUrl });
        FS.UI.toast('ছবি পাঠানো হয়েছে ✓');
      };
    }

    var vBtn = document.getElementById('btn-chat-voice');
    if (vBtn) {
      vBtn.onclick = async function() {
        if (isRecording && mediaRecorder) {
          isRecording = false;
          try { mediaRecorder.stop(); } catch (e) {}
          vBtn.classList.remove('rec-btn-active');
          return;
        }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !global.MediaRecorder) {
          return FS.UI.toast('এই ডিভাইসে ভয়েস রেকর্ডিং সাপোর্ট নেই');
        }
        try {
          var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          recChunks = [];
          mediaRecorder = new MediaRecorder(stream, { audioBitsPerSecond: 16000 });
          mediaRecorder.ondataavailable = function(ev) { if (ev.data && ev.data.size > 0) recChunks.push(ev.data); };
          mediaRecorder.onstop = function() {
            stream.getTracks().forEach(function(t) { t.stop(); });
            var blob = new Blob(recChunks, { type: 'audio/webm' });
            if (blob.size > 38000) {
              FS.UI.toast('ভয়েস নোটটি বড় হয়ে গেছে (সর্বোচ্চ ১৫ সেকেন্ড রেকর্ড করুন)');
              return;
            }
            var rd = new FileReader();
            rd.onload = function() {
              sendPayload({ text: '🎤 ভয়েস মেসেজ', media_type: 'audio', media_url: rd.result });
              FS.UI.toast('ভয়েস মেসেজ পাঠানো হয়েছে ✓');
            };
            rd.readAsDataURL(blob);
          };
          isRecording = true;
          vBtn.classList.add('rec-btn-active');
          mediaRecorder.start();
          FS.UI.toast('রেকর্ডিং শুরু (আবার 🎤 চাপলে থামবে — সর্বোচ্চ ১৫ সেকেন্ড)');
          setTimeout(function() { if (isRecording && mediaRecorder) { isRecording = false; try { mediaRecorder.stop(); } catch (e) {} } }, 15000);
        } catch (err) {
          FS.UI.toast('মাইক্রোফোন অনুমতি পাওয়া যায়নি');
        }
      };
    }

    if (document.getElementById('btn-share-rcpt-pick')) {
      document.getElementById('btn-share-rcpt-pick').onclick = function() { openShareReceiptPicker(state); };
    }
    if (document.getElementById('btn-new-poll')) {
      document.getElementById('btn-new-poll').onclick = openCreatePollModal;
    }
  }

  function openShareReceiptPicker(state) {
    var memMap = {};
    (state.members || []).forEach(function(m) { memMap[m.member_id] = m; });
    var txs = (state.ledger || []).filter(function(t) { return String(t.is_voided) !== 'yes'; })
      .sort(function(a, b) { return Number(b.created_at) - Number(a.created_at); }).slice(0, 12);

    FS.UI.openModal('সাম্প্রতিক রসিদ চ্যাটে শেয়ার করুন',
      txs.length === 0
        ? '<div class="muted-center">শেয়ার করার মতো কোনো লেনদেন এখনো নেই।</div>'
        : txs.map(function(tx) {
            var m = memMap[tx.member_id] || { name: 'সমিতি অফিস', member_no: '-' };
            return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
              '<div><strong>' + FS.esc(m.name) + '</strong> • ' + FS.taka(tx.amount) +
              '<div class="muted">' + FS.esc(FS.TX_TYPE_LABELS[tx.type] || tx.type) + ' • ' + FS.formatDateBn(tx.created_at) + '</div></div>' +
              '<button class="btn btn-sm btn-gold" data-pick-tx="' + FS.esc(tx.tx_id) + '">শেয়ার</button>' +
            '</div>';
          }).join(''),
      function(root) {
        root.querySelectorAll('[data-pick-tx]').forEach(function(b) {
          b.onclick = async function() {
            var tx = txs.find(function(x) { return x.tx_id === b.getAttribute('data-pick-tx'); });
            if (!tx) return;
            var m = memMap[tx.member_id] || { name: 'সমিতি অফিস', member_no: '-' };
            var txt = '[রসিদ] ' + m.name + ' (#' + FS.padMemberNo(m.member_no) + ') • ' + (FS.TX_TYPE_LABELS[tx.type] || tx.type) + ': ' + FS.taka(tx.amount) + ' (' + (FS.WALLET_LABELS[tx.account_type] || tx.account_type) + ') • নং: ' + tx.tx_id;
            FS.UI.closeModal();
            await FS.Sync.enqueueChatFast(FS.App.activeSomityId, 'chat_send', { channel: 'general', text: txt }, { channel: 'general', text: txt });
            FS.UI.toast('রসিদ চ্যাটে শেয়ার হয়েছে ✓');
          };
        });
      }
    );
  }

  function openCreatePollModal() {
    FS.UI.openModal('নতুন পোল / ভোট তৈরি করুন',
      '<label class="field-lbl">ভোটের বিষয় / প্রস্তাবনা *</label><input id="pl-q" class="neo-input" placeholder="যেমন: আগামী মাস থেকে কিস্তি ১,০০০ টাকা করা হোক?" />' +
      '<label class="field-lbl">অপশন ১ *</label><input id="pl-o1" class="neo-input" value="হ্যাঁ, একমত" />' +
      '<label class="field-lbl">অপশন ২ *</label><input id="pl-o2" class="neo-input" value="না, আগেরটাই থাকুক" />' +
      '<label class="field-lbl">অপশন ৩ (ঐচ্ছিক)</label><input id="pl-o3" class="neo-input" placeholder="মিটিংয়ে আলোচনা করা হোক" />' +
      '<label class="field-lbl">অপশন ৪ (ঐচ্ছিক)</label><input id="pl-o4" class="neo-input" placeholder="ঐচ্ছিক অপশন" />' +
      '<button id="btn-pl-save" class="btn btn-coral" style="width:100%;margin-top:14px;">ভোট চালু করুন</button>',
      function() {
        document.getElementById('btn-pl-save').onclick = async function() {
          var q = document.getElementById('pl-q').value.trim();
          if (q.length < 3) return FS.UI.toast('ভোটের বিষয় লিখুন');
          var opts = ['pl-o1', 'pl-o2', 'pl-o3', 'pl-o4'].map(function(id) { return document.getElementById(id).value.trim(); }).filter(Boolean);
          if (opts.length < 2) return FS.UI.toast('কমপক্ষে ২টি অপশন দিন');
          var pollObj = { options: opts, votes: {} };
          FS.UI.closeModal();
          await FS.Sync.enqueueChatFast(FS.App.activeSomityId, 'chat_send',
            { channel: 'general', text: 'ভোট: ' + q, poll: pollObj, is_pinned: true },
            { channel: 'general', text: 'ভোট: ' + q, poll_json: JSON.stringify(pollObj), is_pinned: 'yes' }
          );
          FS.UI.toast('নতুন ভোট চালু হয়েছে ✓');
        };
      }
    );
  }
})(window);
