(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  var topMode = 'rooms'; // 'recent' | 'rooms' | 'dm'
  var activeChannel = 'general';
  var activeDmPeer = null; // { user_id, name, member_no }
  var replyTarget = null;
  var searchText = '';
  var chatPageLimit = 100;
  var mediaRecorder = null;
  var recChunks = [];
  var isRecording = false;
  var lastContainer = null;

  var QUICK_EMOJIS = ['👍', '❤️', '😂', '🔥', '👏'];
  var QUICK_CHIPS = ['আসসালামু আলাইকুম', 'কিস্তি পাঠিয়ে দিয়েছি ✓', 'ধন্যবাদ', 'মিটিং কবে?', 'আমি একমত 👍'];

  function formatTimeBn(ts) {
    if (!ts) return '';
    var d = new Date(Number(ts));
    if (isNaN(d.getTime())) return '';
    var h = d.getHours();
    var m = String(d.getMinutes()).padStart(2, '0');
    var ampm = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12 || 12;
    return FS.formatDateBn(ts) + ', ' + FS.toBn(h12 + ':' + m) + ' ' + ampm;
  }

  function parseJsonSafe(raw) {
    if (!raw) return null;
    try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return null; }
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

  function getClearedMap(uid, sid) {
    return FS.Store.getTenant(uid, sid, 'chat_cleared_ts', {});
  }
  function setClearedForChannel(uid, sid, ch, ts) {
    var m = getClearedMap(uid, sid);
    m[ch] = ts;
    FS.Store.setTenant(uid, sid, 'chat_cleared_ts', m);
  }

  function getRoomMeta(state) {
    var session = FS.Auth.getSession();
    var uid = session && session.user ? session.user.user_id : '';
    var sid = FS.App.activeSomityId;
    var isMemView = FS.isMemberViewActive ? FS.isMemberViewActive(state) : (state.role === 'member');
    var isAdmin = !isMemView && FS.hasPerm(state, 'can_post_notice');
    var isCommittee = !isMemView && (['owner', 'admin', 'cashier', 'auditor'].indexOf(state.role) !== -1 || FS.hasPerm(state, 'can_view_audit'));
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
    var clearedBefore = Number(getClearedMap(rm.uid, rm.sid)[rm.curChan] || 0);

    var msgMap = {};
    allMsgs.forEach(function(m) { msgMap[m.msg_id] = m; });

    var filtered = allMsgs.filter(function(m) {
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

    var pinnedInChannel = filtered.filter(function(m) { return m.is_pinned === 'yes'; }).slice(-1)[0];
    var olderCount = Math.max(0, filtered.length - chatPageLimit);
    var visibleMsgs = olderCount > 0 ? filtered.slice(filtered.length - chatPageLimit) : filtered;
    var loadMoreHtml = olderCount > 0
      ? '<div style="text-align:center;margin-bottom:10px;"><button type="button" id="btn-chat-load-more" class="btn btn-sm btn-blue">আরও পুরোনো বার্তা দেখুন (বাকি ' + FS.toBn(olderCount) + 'টি)</button></div>'
      : '';

    var listHtml = visibleMsgs.length ? loadMoreHtml + visibleMsgs.map(function(m) {
      var mine = m.sender_id === rm.uid;
      var isNotice = m.channel === 'announcements';
      var plainText = displayMsgText(rm.sid, m);
      var isReceiptCard = plainText.indexOf('[রসিদ]') === 0;
      var poll = parseJsonSafe(m.poll_json);
      var meta = parseJsonSafe(m.meta_json) || {};

      var replyHtml = '';
      if (m.reply_to && msgMap[m.reply_to]) {
        var orig = msgMap[m.reply_to];
        var origPlain = displayMsgText(rm.sid, orig);
        replyHtml = '<div class="chat-reply-quote"><strong>' + FS.esc(orig.sender_name) + '</strong>: ' + FS.esc(origPlain.slice(0, 90)) + '</div>';
      }

      var mediaHtml = '';
      if (meta.media_type === 'image' && meta.media_url) {
        mediaHtml = '<img src="' + FS.esc(meta.media_url) + '" class="chat-media-img" alt="ছবি" />';
      } else if (meta.media_type === 'audio' && meta.media_url) {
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

      var reacts = meta.reactions || {};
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

      var bodyHtml = isReceiptCard
        ? '<div class="chat-receipt-card"><div style="font-weight:700;color:#059669;margin-bottom:3px;">' + FSIcons.svg('receipt', 14) + ' শেয়ারকৃত ডিজিটাল রসিদ</div><div>' + FS.esc(plainText.replace('[রসিদ]', '').trim()) + '</div></div>'
        : (plainText ? '<div style="white-space:pre-wrap;word-break:break-word;">' + FS.esc(plainText) + '</div>' : '');

      var statusTick = mine ? (m._pending ? ' 🕒' : ' ✓') : '';
      var encLock = (rm.isDm && FS.DmCrypto && FS.DmCrypto.isEncrypted(m.text)) ? ' 🔒' : '';

      return '<div class="chat-bubble ' + (mine ? 'mine' : '') + (isNotice ? ' notice' : '') + '" style="' + (m._pending ? 'opacity:0.78;' : '') + '">' +
        '<div class="chat-meta row-between">' +
          '<span>' + FS.esc(m.sender_name) + (m.is_pinned === 'yes' ? ' • পিন্ড' : '') + encLock + '</span>' +
          '<span>' + formatTimeBn(m.created_at) + statusTick + '</span>' +
        '</div>' +
        replyHtml + bodyHtml + mediaHtml + pollHtml + reactBarHtml +
        (!m._pending ?
          '<div class="chat-bubble-actions">' +
            '<button type="button" class="chat-act-link" data-react-pick="' + FS.esc(m.msg_id) + '">😊+</button>' +
            (rm.canWrite ? '<button type="button" class="chat-act-link" data-reply-id="' + FS.esc(m.msg_id) + '">রিপ্লাই</button>' : '') +
            (rm.isAdmin && !rm.isDm ? '<button type="button" class="chat-act-link" data-pin-id="' + FS.esc(m.msg_id) + '" data-pin-next="' + (m.is_pinned === 'yes' ? '0' : '1') + '">' + (m.is_pinned === 'yes' ? 'আনপিন' : 'পিন') + '</button>' : '') +
          '</div>' : '') +
      '</div>';
    }).join('') : '<div class="muted-center">এই চ্যানেলে এখনো কোনো বার্তা নেই।</div>';

    return { listHtml: listHtml, msgMap: msgMap, pinnedInChannel: pinnedInChannel, clearedBefore: clearedBefore };
  }

  function bindMessageActions(scrollEl, state, rm, msgMap) {
    if (!scrollEl) return;
    scrollEl.querySelectorAll('[data-reply-id]').forEach(function(btn) {
      btn.onclick = function() {
        var m = msgMap[btn.getAttribute('data-reply-id')];
        if (!m) return;
        replyTarget = { msg_id: m.msg_id, sender_name: m.sender_name, text: displayMsgText(rm.sid, m) };
        if (lastContainer) FS.Chat.render(lastContainer, state);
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
  }

  FS.Chat = {
    isInDmRoom: function() { return topMode === 'dm' && !!activeDmPeer; },
    exitDmRoom: function() {
      if (topMode === 'dm' && activeDmPeer) {
        activeDmPeer = null;
        replyTarget = null;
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
    },

    // Updates ONLY #chat-scroll in place so keyboard focus & input text NEVER break during send/poll/search!
    updateMessagesInPlace: function(state) {
      var scrollEl = document.getElementById('chat-scroll');
      if (!scrollEl || !state) return;
      var rm = getRoomMeta(state);
      FS.Chat.markSeen(rm.uid, rm.sid, state);
      var built = buildMessagesHtml(state, rm);
      scrollEl.innerHTML = built.listHtml;
      scrollEl.scrollTop = scrollEl.scrollHeight;
      bindMessageActions(scrollEl, state, rm, built.msgMap);
    if (document.getElementById('btn-chat-load-more')) {
      document.getElementById('btn-chat-load-more').onclick = function() {
        chatPageLimit += 100;
        FS.Chat.render(container, state);
      };
    }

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
      return msgs.filter(function(m) {
        return Number(m.created_at || 0) > lastSeen && m.sender_id !== userId;
      }).length;
    },

    markSeen: function(userId, somityId, state) {
      if (!userId || !somityId || !state) return;
      var maxTs = (state.chat || []).reduce(function(acc, m) {
        return Math.max(acc, Number(m.created_at || 0));
      }, Date.now());
      FS.Store.setTenant(userId, somityId, 'last_chat_seen_ts', maxTs);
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
        (state.audit || []).slice(-35).forEach(function(a) {
          out.push({
            id: 'N_AU_' + a.audit_id,
            cat: 'audit',
            title: a.action + ' • ' + (a.actor_name || ''),
            body: 'টার্গেট: ' + (a.target_id || '-'),
            ts: Number(a.created_at || 0)
          });
        });
        return out.sort(function(a, b) { return b.ts - a.ts; });
      }

      FS.UI.openModal('পূর্ণ নোটিফিকেশন আর্কাইভ',
        '<div class="row-between" style="margin-bottom:8px;">' +
          '<div class="chip-bar" style="padding:0;">' +
            '<button class="chip-btn active" data-nf="all">সব</button>' +
            '<button class="chip-btn" data-nf="unread">অপঠিত</button>' +
            '<button class="chip-btn" data-nf="notice">নোটিশ/পোল</button>' +
            '<button class="chip-btn" data-nf="audit">অডিট</button>' +
          '</div>' +
          '<button id="btn-nf-markall" class="btn btn-sm btn-green">সব পঠিত</button>' +
        '</div>' +
        '<div id="nf-list-box" style="max-height:55vh;overflow-y:auto;"></div>',
        function(root) {
          var allItems = buildItems();
          function draw() {
            var list = allItems.filter(function(it) {
              if (filterCat === 'unread') return !seenSet[it.id];
              if (filterCat === 'notice') return it.cat === 'notice';
              if (filterCat === 'audit') return it.cat === 'audit';
              return true;
            });
            var box = document.getElementById('nf-list-box');
            box.innerHTML = list.length ? list.map(function(it) {
              var isUnread = !seenSet[it.id];
              return '<div class="neo-inset" style="margin-bottom:7px;cursor:pointer;' + (isUnread ? 'border-left:4px solid var(--accent);' : 'opacity:0.8;') + '" data-nf-read="' + FS.esc(it.id) + '">' +
                '<div class="row-between"><strong style="font-size:12.5px;">' + FS.esc(it.title) + '</strong><span class="muted">' + formatTimeBn(it.ts) + '</span></div>' +
                '<div class="muted" style="margin-top:3px;">' + FS.esc(String(it.body).slice(0, 140)) + '</div>' +
              '</div>';
            }).join('') : '<div class="muted-center">এই ফিল্টারে কোনো নোটিফিকেশন নেই।</div>';

            box.querySelectorAll('[data-nf-read]').forEach(function(el) {
              el.onclick = function() {
                seenSet[el.getAttribute('data-nf-read')] = Date.now();
                FS.Store.setTenant(uid, sid, 'notif_seen_ids', seenSet);
                draw();
              };
            });
          }
          draw();
          root.querySelectorAll('[data-nf]').forEach(function(b) {
            b.onclick = function() {
              filterCat = b.getAttribute('data-nf');
              root.querySelectorAll('[data-nf]').forEach(function(x) { x.classList.toggle('active', x === b); });
              draw();
            };
          });
          document.getElementById('btn-nf-markall').onclick = function() {
            allItems.forEach(function(it) { seenSet[it.id] = Date.now(); });
            FS.Store.setTenant(uid, sid, 'notif_seen_ids', seenSet);
            FS.UI.toast('সব নোটিফিকেশন পঠিত হিসেবে চিহ্নিত ✓');
            draw();
          };
        }
      );
    },

    render: function(container, state) {
      lastContainer = container;
      var gFlags = (FS.Auth.getAppConfig().feature_flags) || {};
      if (gFlags.enable_chat === false) {
        container.innerHTML = '<div class="neo-card muted-center">চ্যাট মডিউলটি বর্তমানে অ্যাপ অ্যাডমিন কর্তৃক বন্ধ রাখা হয়েছে।</div>';
        return;
      }

      var rm = getRoomMeta(state);
      FS.Chat.markSeen(rm.uid, rm.sid, state);
      if (FS.App && typeof FS.App.updateUnreadBadge === 'function') FS.App.updateUnreadBadge();

      var allMsgs = (state.chat || []).slice().sort(function(a, b) {
        return Number(a.created_at || 0) - Number(b.created_at || 0);
      });
      var soundOn = FS.getChatSound();

      var headerHtml =
        '<div class="seg-tabs">' +
          '<button class="seg-tab ' + (topMode === 'recent' ? 'active' : '') + '" data-ctop="recent">রিসেন্ট</button>' +
          '<button class="seg-tab ' + (topMode === 'rooms' ? 'active' : '') + '" data-ctop="rooms">সমিতি রুম</button>' +
          '<button class="seg-tab ' + (topMode === 'dm' ? 'active' : '') + '" data-ctop="dm">১-টু-১ মেসেজ</button>' +
        '</div>' +
        '<div class="row-between" style="margin-bottom:8px;gap:6px;">' +
          '<input id="chat-search" class="neo-input" value="' + FS.esc(searchText) + '" placeholder="বার্তা বা নাম খুঁজুন..." style="padding:8px 12px;font-size:12.5px;" />' +
          '<button id="btn-notif-arch" class="btn btn-sm btn-gold" style="white-space:nowrap;">' + FSIcons.svg('bell', 14) + ' আর্কাইভ</button>' +
          '<button id="btn-chat-sound" class="btn btn-sm" style="white-space:nowrap;">' + (soundOn ? '🔊' : '🔇') + '</button>' +
        '</div>';

      if (topMode === 'recent') {
        renderRecentThreads(container, state, headerHtml, allMsgs, rm);
      } else if (topMode === 'dm' && !activeDmPeer) {
        renderDmDirectory(container, state, headerHtml, allMsgs, rm);
      } else {
        renderActiveRoom(container, state, headerHtml, rm);
      }
    }
  };

  function bindCommonHeader(container, state, isRoomView) {
    container.querySelectorAll('[data-ctop]').forEach(function(b) {
      b.onclick = function() {
        topMode = b.getAttribute('data-ctop');
        if (topMode !== 'dm') activeDmPeer = null;
        replyTarget = null;
        FS.Chat.render(container, state);
      };
    });
    var sInp = document.getElementById('chat-search');
    if (sInp) {
      sInp.oninput = function(e) {
        searchText = e.target.value;
        if (isRoomView) {
          var latestState = FS.Store.getSomityState(FS.Auth.getSession().user.user_id, FS.App.activeSomityId);
          FS.Chat.updateMessagesInPlace(latestState);
        } else {
          FS.Chat.render(container, state);
          var refocus = document.getElementById('chat-search');
          if (refocus) { refocus.focus(); refocus.setSelectionRange(searchText.length, searchText.length); }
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

  function renderRecentThreads(container, state, headerHtml, allMsgs, rm) {
    var memByUid = {};
    (state.members || []).forEach(function(m) { if (m.user_id) memByUid[m.user_id] = m; });

    var threadMap = {};
    allMsgs.forEach(function(m) {
      var ch = String(m.channel || 'general');
      if (ch === 'admin_room' && !rm.isCommittee) return;
      threadMap[ch] = m;
    });

    var threads = Object.keys(threadMap).map(function(ch) {
      var last = threadMap[ch];
      var title = ch === 'general' ? 'সমিতি গ্রুপ চ্যাট'
        : (ch === 'announcements' ? 'অফিশিয়াল নোটিশ বোর্ড'
        : (ch === 'admin_room' ? 'কমিটি রুম' : 'ব্যক্তিগত চ্যাট'));
      var dmPeer = null;
      if (ch.indexOf('dm::') === 0 || ch.indexOf('dm_') === 0) {
        var parts = ch.indexOf('dm::') === 0 ? ch.split('::') : [];
        var meta0 = parseJsonSafe(last.meta_json) || {};
        var otherUid = parts.length === 3 ? (parts[1] === rm.uid ? parts[2] : parts[1]) : (last.sender_id === rm.uid ? (meta0.dm_to_id || '') : last.sender_id);
        if (!otherUid || otherUid === rm.uid) return null; // Never show self-DM thread
        var pm = memByUid[otherUid];
        title = pm ? pm.name : (last.sender_id === rm.uid ? (meta0.dm_to_name || 'সদস্য') : last.sender_name);
        dmPeer = { user_id: otherUid, name: title, member_no: pm ? pm.member_no : '-' };
      }
      return { ch: ch, title: title, last: last, dmPeer: dmPeer };
    }).filter(Boolean).sort(function(a, b) { return Number(b.last.created_at || 0) - Number(a.last.created_at || 0); });

    if (searchText) {
      var q = searchText.toLowerCase();
      threads = threads.filter(function(t) {
        return t.title.toLowerCase().indexOf(q) !== -1 || displayMsgText(rm.sid, t.last).toLowerCase().indexOf(q) !== -1;
      });
    }

    container.innerHTML = headerHtml +
      (threads.length === 0
        ? '<div class="neo-card muted-center">এখনো কোনো সাম্প্রতিক চ্যাট থ্রেড নেই।</div>'
        : threads.map(function(t) {
            var isDm = !!t.dmPeer;
            var prevTxt = displayMsgText(rm.sid, t.last) || 'মিডিয়া বার্তা';
            return '<div class="neo-card row-between" style="cursor:pointer;padding:13px;" data-open-thr="' + FS.esc(t.ch) + '">' +
              '<div style="overflow:hidden;">' +
                '<div><strong>' + FS.esc(t.title) + '</strong> ' + (isDm ? '<span class="badge badge-blue">🔒 DM</span>' : '<span class="badge">রুম</span>') + '</div>' +
                '<div class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:3px;">' +
                  FS.esc(t.last.sender_name) + ': ' + FS.esc(prevTxt.slice(0, 65)) +
                '</div>' +
              '</div>' +
              '<span class="muted" style="white-space:nowrap;font-size:11px;">' + FS.formatDateBn(t.last.created_at) + '</span>' +
            '</div>';
          }).join('')
      );

    bindCommonHeader(container, state, false);
    container.querySelectorAll('[data-open-thr]').forEach(function(el) {
      el.onclick = function() {
        var ch = el.getAttribute('data-open-thr');
        var found = threads.find(function(x) { return x.ch === ch; });
        if (found && found.dmPeer) {
          topMode = 'dm';
          activeDmPeer = found.dmPeer;
        } else {
          topMode = 'rooms';
          activeChannel = ch;
          activeDmPeer = null;
        }
        FS.Chat.render(container, state);
      };
    });
  }

  function renderDmDirectory(container, state, headerHtml, allMsgs, rm) {
    var peers = (state.members || []).filter(function(m) {
      return m.status === 'active' && m.user_id && m.user_id !== rm.uid;
    });
    if (searchText) {
      var q = searchText.toLowerCase();
      peers = peers.filter(function(m) {
        return String(m.name || '').toLowerCase().indexOf(q) !== -1 || String(m.phone || '').indexOf(q) !== -1;
      });
    }

    container.innerHTML = headerHtml +
      '<div class="neo-card" style="padding:13px;">' +
        '<strong>ব্যক্তিগত (১-টু-১) মেসেজের জন্য সদস্য বাছুন (' + FS.toBn(peers.length) + ')</strong>' +
        '<div class="muted" style="margin-bottom:10px;">🔒 ১-টু-১ ব্যক্তিগত মেসেজ এনক্রিপ্টেড অবস্থায় সংরক্ষিত থাকে — অন্য কোনো সদস্য বা শিট থেকে এটি পড়া যায় না।</div>' +
        (peers.length === 0
          ? '<div class="muted-center">অ্যাপে যুক্ত অন্য কোনো সক্রিয় সদস্য এখনো নেই।</div>'
          : peers.map(function(m) {
              var dmCh = makeDmChannel(rm.uid, m.user_id);
              var cnt = allMsgs.filter(function(x) { return x.channel === dmCh; }).length;
              return '<div class="neo-inset row-between" style="margin-bottom:8px;cursor:pointer;" data-dm-uid="' + FS.esc(m.user_id) + '">' +
                '<div><strong>' + FS.esc(m.name) + ' <span class="muted">#' + FS.esc(FS.padMemberNo(m.member_no)) + '</span></strong>' +
                '<div class="muted">' + FS.esc(FS.ROLE_LABELS[m.role] || m.role) + ' • ' + FS.toBn(m.phone) + '</div></div>' +
                '<span class="badge badge-blue">' + (cnt > 0 ? FS.toBn(cnt) + ' বার্তা' : 'মেসেজ →') + '</span>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    bindCommonHeader(container, state, false);
    container.querySelectorAll('[data-dm-uid]').forEach(function(el) {
      el.onclick = function() {
        var peer = peers.find(function(x) { return x.user_id === el.getAttribute('data-dm-uid'); });
        if (!peer || peer.user_id === rm.uid) return;
        activeDmPeer = { user_id: peer.user_id, name: peer.name, member_no: peer.member_no };
        replyTarget = null;
        FS.Chat.render(container, state);
      };
    });
  }

  function renderActiveRoom(container, state, headerHtml, rm) {
    var built = buildMessagesHtml(state, rm);

    var roomSubTabsHtml = '';
    if (rm.isDm) {
      roomSubTabsHtml =
        '<div class="glass-card row-between" style="padding:10px 13px;margin-bottom:10px;">' +
          '<div><strong>' + FS.esc(activeDmPeer.name) + '</strong> <span class="badge badge-blue">🔒 এনক্রিপ্টেড DM</span></div>' +
          '<div class="row-gap" style="gap:6px;">' +
            '<button id="btn-dm-back" class="btn btn-sm">← তালিকা</button>' +
            '<button id="btn-chat-clr" class="btn btn-sm">ক্লিয়ার</button>' +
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

    container.innerHTML = headerHtml + roomSubTabsHtml +
      '<div class="neo-card" style="padding:13px;">' +
        '<div id="chat-pin-slot">' + pinnedStripHtml + '</div>' +
        '<div class="chat-list" id="chat-scroll">' + built.listHtml + '</div>' +
        composerHtml +
      '</div>';

    var scrollEl = document.getElementById('chat-scroll');
    if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight;

    bindCommonHeader(container, state, true);
    bindMessageActions(scrollEl, state, rm, built.msgMap);

    if (document.getElementById('btn-dm-back')) {
      document.getElementById('btn-dm-back').onclick = function() { activeDmPeer = null; FS.Chat.render(container, state); };
    }
    if (document.getElementById('btn-chat-clr')) {
      document.getElementById('btn-chat-clr').onclick = function() {
        if (built.clearedBefore > 0) {
          setClearedForChannel(rm.uid, rm.sid, rm.curChan, 0);
          FS.UI.toast('ক্লিয়ার করা চ্যাট ফিরিয়ে আনা হয়েছে ✓');
        } else {
          setClearedForChannel(rm.uid, rm.sid, rm.curChan, Date.now());
          FS.UI.toast('শুধু আপনার ডিভাইস থেকে এই চ্যাট ক্লিয়ার করা হয়েছে');
        }
        FS.Chat.render(container, state);
      };
    }

    container.querySelectorAll('[data-ch]').forEach(function(b) {
      b.onclick = function() { activeChannel = b.getAttribute('data-ch'); chatPageLimit = 100; replyTarget = null; FS.Chat.render(container, state); };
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

      // 0ms Optimistic UI render + fast 1-tab sync (no redundant double refreshActive!)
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
